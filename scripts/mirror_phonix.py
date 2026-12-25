"""Mirror verified spectra into a bounded GitHub Pages artifact.

Load only plain files from the data branch. Never execute its contents.
Remaining records stay reachable through the versioned remote data URL.
"""
import gzip
import hashlib
import json
from pathlib import Path
import re
import sys

LIMIT = 500 * 1024 * 1024


def mirror(root, dist, limit=LIMIT):
    seed = dist / "data" / "archive-index.json.gz"
    with gzip.open(seed, "rt") as f:
        index = json.load(f)
    with gzip.open(root / "index.json.gz", "rt") as f:
        snapshot = json.load(f)
    with gzip.open(dist / "data" / "phonix.json.gz", "rt") as f:
        allowed = dict(json.load(f))
    total = mirrored = 0
    for key in sorted(snapshot, key=lambda k: (int(k.split('-')[0]), k)):
        row = snapshot[key]
        if (not re.fullmatch(r'\d+(?:-volrelax)?', key) or key not in allowed
                or key in index or len(row) != 5):
            continue
        folder = (int(key.split('-')[0]) - 1) // 1000 + 1
        f = root / str(folder) / (key + '.px.gz')
        if f.is_symlink() or f.parent.is_symlink() or not f.is_file():
            continue
        if total + f.stat().st_size > limit:
            index[key] = row + ['remote']
            continue
        raw = f.read_bytes()
        if hashlib.sha256(raw).hexdigest()[:16] != row[4]:
            raise ValueError('Invalid data branch object ' + key)
        (seed.parent / 'archive' / (key + '.psb')).write_bytes(raw)
        index[key] = row
        total += len(raw)
        mirrored += 1
    seed.write_bytes(gzip.compress(json.dumps(index, separators=(',', ':'),allow_nan=False).encode(),mtime=0))
    print(f'Mirrored {mirrored} more dispersions ({total:,} bytes), {len(index)} available.')


if __name__ == '__main__':
    mirror(Path(sys.argv[1]), Path(sys.argv[2]))
