"""Group local seed spectra into source ZIPs. Vite serves the members individually."""
import json
import sys
import zipfile
from pathlib import Path

from phonix_publish import prepare, DATA, PLAN, index_bytes
from tempfile import TemporaryDirectory


def bundle(folder, n, out):
    files = []
    result = prepare(folder, out, n)
    parts, size = [[]], 0
    for path in sorted(out.glob('*.px.gz')):
        if size + path.stat().st_size > 460000 and parts[-1]:
            parts.append([])
            size = 0
        size += path.stat().st_size
        parts[-1].append(path)
    target = DATA.parent.parent / 'datasets' / 'phonix'
    target.mkdir(exist_ok=True,parents=True)
    for i, group in enumerate(parts):
        name = target / f'{n:04}-{i:02}.zip'
        files.append(name)
        with zipfile.ZipFile(name,'w') as z:
            for f in group:
                z.writestr(zipfile.ZipInfo(f.name),f.read_bytes())
    for stale in target.glob(f'{n:04}-*.zip'):
        if stale not in files:
            stale.unlink()
    audit=json.loads((out/'audit.json').read_bytes())
    audit['batch']=f'data_{(n-1)*1000+1:07}-{n*1000:07}.tar.gz'
    (target / f'{n:04}-audit.json').write_text(json.dumps(audit,indent=2)+'\n')
    return result


if __name__ == '__main__':
    # Match by the verified input digest. The seed can contain nonadjacent batches.
    known = {digest: (int(name[5:12]) - 1) // 1000 + 1
             for name, _, digest in PLAN['files']}
    folders = {}
    for arg in sys.argv[1:]:
        folder = Path(arg)
        audit = json.loads((folder / 'audit.json').read_bytes())
        number = known.get(audit['sha256'])
        if not number or number in folders:
            raise SystemExit('Unknown or repeated Phonix batch: ' + arg)
        folders[number] = folder
    existing = {int(path.name.split('-')[0]) for path in
                (DATA.parent.parent / 'datasets' / 'phonix').glob('*-audit.json')}
    if not folders or existing - folders.keys():
        raise SystemExit('Supply every seed batch. Missing: ' + str(sorted(existing - folders.keys())))
    merged = {}
    with TemporaryDirectory() as tmp:
        for number, folder in sorted(folders.items()):
            rows = bundle(folder,number,Path(tmp)/str(number))
            print('Packaged',len(rows), 'records in batch', number,flush=True)
            merged.update(rows)
    (DATA/'archive-index.json.gz').write_bytes(index_bytes(merged))
