"""Prepare verified Phonix batches for the viewer, with an optional data-only git ref.

All parsing happens before any data can enter the public index. Only send the
small packed spectra, audit reports and index to the data ref. Do not commit tars.
"""
import argparse
import collections
import gzip
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess as sp
import tempfile
import time

from build_phonix_bands import build, encode
from pack_bands import pack

SRC = Path(__file__).resolve().parent
PLAN = json.loads((SRC / 'phonix-batches.json').read_text())
BASE = 'https://huggingface.co/datasets/phonix-db/phonix-full/resolve/' + PLAN['revision'] + '/subset_tar/'
DATA = SRC.parent / 'public/data'
REF = 'refs/heads/phonix-data'
NOTICE = """# Phonix dispersions for Phonon Studio

Generated from [Phonix v2026.03.28](https://huggingface.co/datasets/phonix-db/phonix-full).
M. Ohnishi et al., npj Computational Materials 12, 150 (2026).
[Paper](https://doi.org/10.1038/s41524-026-02033-w) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

We extracted harmonic path frequencies and static primitive cells, associated each
calculation with its own relaxation flags, and compressed the results for display.
No path eigenvectors. This release predates the correction to Born effective
charges. Check the revised calculation before publication. Each batch has its own
audit report. This independent project is not endorsed by the data provider.
"""


def digest(b):
    return hashlib.sha256(b).hexdigest()


def read_gz(path):
    with gzip.open(path, 'rt') as f:
        return json.load(f)


def composition(types):
    import math
    counts = collections.Counter(types)
    divisor = math.gcd(*counts.values())
    return {k: v // divisor for k, v in counts.items()}


def formula_counts(formula):
    # Parenthesized stoichiometry, e.g. Ca(NO3)2. Reject unknown syntax.
    def group(m):
        return ''.join(el + str(int(n or 1)*int(m[2] or 1)) for el,n in
                       re.findall(r'([A-Z][a-z]?)([0-9]*)', m[1]))
    expanded = re.sub(r'\(((?:[A-Z][a-z]?[0-9]*)+)\)([0-9]*)',group,formula)
    parts = re.findall(r'([A-Z][a-z]?)([0-9]*)',expanded)
    counts = collections.Counter()
    if ''.join(a+b for a,b in parts) == expanded:
        for el,n in parts:
            counts[el] += int(n or '1')
    return counts


def prepare(directory, target, number):
    """Return catalog entries. The original file key is independent of the DOS key."""
    info = read_gz(DATA / 'phonix-info.json.gz')
    index = {}
    audit = json.loads((directory / 'audit.json').read_text())
    target.mkdir(parents=True, exist_ok=True)
    audit['unmatchedFormula'] = []
    for key, meta in json.loads((directory / 'bands.json').read_text()).items():
        if (int(key.split('-')[0]) - 1) // 1000 + 1 != number:
            raise ValueError('ID outside batch: ' + key)
        obj = read_gz(directory / (key + '.json.gz'))
        formula = info[key][0]
        counts = formula_counts(formula)
        if not counts or composition(counts) != composition(obj['cell']['types']):
            audit['unmatchedFormula'].append(key)
            continue
        body = pack(obj)
        freq = obj['archiveBands']['frequencies']
        # Preserve the sign and magnitude. A negative sample is not a stability verdict.
        minimum = min(map(min, freq))
        index[key] = [*meta, minimum, digest(body)[:16]]
        (target / (key + '.px.gz')).write_bytes(body)
    audit['published'] = len(index)
    (target / 'audit.json').write_bytes(encode(audit))
    return index


def index_bytes(bands):
    return gzip.compress(encode(bands), compresslevel=6, mtime=0)


def git(*args, raw=False, check=True, env=None):
    p = sp.run(['git', *args], stdout=sp.PIPE, check=check, env=env)
    if not check:
        return p.returncode
    return p.stdout if raw else p.stdout.decode().strip()


def tip():
    value = git('ls-remote', 'origin', REF)
    if not value:
        return None
    git('fetch', '-q', '--no-tags', '--depth=1', '--filter=blob:none', 'origin', REF)
    return git('rev-parse', 'FETCH_HEAD')


def get_index(parent):
    if not parent:
        return {}
    return json.loads(gzip.decompress(git('show',parent+':index.json.gz',raw=True)))


def publish(out, updates, batch_ids):
    # Keep the source checkout untouched. The separate index starts with the
    # current data tip on each attempt, so independent runners can publish safely.
    with tempfile.TemporaryDirectory() as tmp:
        env = dict(os.environ, GIT_INDEX_FILE=tmp+'/index', GIT_WORK_TREE=str(out.resolve()))
        (out / 'README.md').write_text(NOTICE)
        for n in range(7):
            parent = tip()
            if parent and not git('ls-tree', '--name-only',parent,'index.json.gz'):
                raise RuntimeError('Unexpected data ref. No changes made.')
            merged = get_index(parent)
            if merged.keys() & updates.keys():
                raise RuntimeError('An existing dispersion would be overwritten')
            merged.update(updates)
            (out / 'index.json.gz').write_bytes(index_bytes(merged))
            git('read-tree',parent or '--empty',env=env)
            git('add','--','README.md','index.json.gz', *batch_ids,env=env)
            tree = git('write-tree',env=env)
            args = ['-p',parent] if parent else []
            sha = git('commit-tree',tree,*args,'-m',f'Phonix v2026.03.28 · {len(merged)} verified dispersions',env=env)
            if git('push','-q','origin',sha+':'+REF,check=False)==0:
                print('Published',len(updates),'total',len(merged),flush=True)
                return
            time.sleep(3+n*4)
    raise RuntimeError('Push failed. Existing publications are safe.')


def ci(shard):
    previous = tip()
    done = set(git('ls-tree','-d','--name-only',previous).splitlines()) if previous else set()
    failures = []
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        out = root / 'public'
        updates, paths = {}, []
        posted = 0
        for idx, (name, size, sha) in enumerate(PLAN['files']):
            number = (int(name[5:12])-1)//1000+1
            folder = str(number)
            if idx % 4 != shard or folder in done or number <= PLAN['bundled']:
                continue
            if not re.fullmatch(r'data_\d{7}-\d{7}\.tar\.gz',name):
                raise ValueError(name)
            print('Retrieving',name,size,flush=True)
            try:
                with tempfile.TemporaryDirectory(dir=root) as work:
                    raw = Path(work)/name
                    sp.run(['curl','--fail','--silent','--show-error','--location','--retry','3',
                            '--connect-timeout','30','--max-time','1800','--proto','=https',
                            '--output',str(raw),BASE+name],check=True)
                    if raw.stat().st_size != size:
                        raise ValueError('Size mismatch')
                    built = Path(work)/'extracted'
                    build(raw,built,sha256=sha)
                    rows = prepare(built,out/folder,number)
                    print('Verified',len(rows),name,flush=True)
                    updates.update(rows)
                    paths.append(folder)
                    posted += size
            except (OSError, ValueError, EOFError, sp.CalledProcessError) as error:
                print('::warning::Skipped',name,str(error)[:160],flush=True)
                failures.append(name)
                if len(failures) >= 5 and not paths and not posted:
                    break
                continue
            if posted >= 2400000000 or len(paths) >= 14 or not done:
                publish(out,updates,paths)
                done.update(paths)
                updates, paths, posted = {}, [], 0
        if paths:
            publish(out,updates,paths)
    if failures:
        raise RuntimeError('Rerun to resume failed batches: '+', '.join(failures))


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--shard',type=int,choices=range(4),required=True)
    args = p.parse_args()
    ci(args.shard)
