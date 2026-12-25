"""Build the space-group index from per-source structures and metadata.
Reruns reuse a local cache of numbers. Upstream MP DFPT files are never published.
"""

import argparse
import gzip
import json
import re
import subprocess
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pyarrow.parquet as pq
import spglib

OUT = Path(__file__).resolve().parents[1] / "public" / "data"
MP = "https://materialsproject-parsed.s3.amazonaws.com/ph-dos/dfpt/mp-"
DB = "https://henriquemiranda.github.io/phononwebsite/data/phonondb2017/mp-"
SYMPREC = 0.001


def identify(lattice, pos, types):
    codes = {t: i + 1 for i, t in enumerate(sorted(set(types)))}
    group = spglib.get_symmetry_dataset(
        (lattice, pos, [codes[t] for t in types]), symprec=SYMPREC
    )
    return group.number if group is not None else None


def fetch(row):
    source, mid, cache = row
    name = cache / (source + "-" + mid + ".txt")
    if name.is_file():
        return int(name.read_text())
    url = (MP if source == "MP" else DB) + mid + ".json.gz"
    try:
        r = subprocess.run(
            ["curl", "-fsSL", "--max-time", "40", "--retry", "1", url],
            capture_output=True,
            check=True,
        )
        data = json.loads(
            gzip.decompress(r.stdout) if r.stdout[:2] == b"\x1f\x8b" else r.stdout
        )
        if source == "MP":
            cell = data["structure"]
            number = identify(
                cell["lattice"]["matrix"],
                [site["abc"] for site in cell["sites"]],
                [site["species"][0]["element"] for site in cell["sites"]],
            )
        else:
            number = identify(data["lattice"], data["atom_pos_red"], data["atom_types"])
        if number:
            name.write_text(str(number))
        return number
    except (KeyError, ValueError, OSError, subprocess.CalledProcessError) as err:
        print("Check", source, mid, str(err)[:180], flush=True)
        return None


def build(args):
    args.cache.mkdir(parents=True, exist_ok=True)
    nims = {
        id: int(n)
        for id, n in re.findall(
            r"^\| (\d+) \| [^|]+ \| [^|]+?\((\d+)\) \|",
            args.nims.read_text(),
            re.MULTILINE,
        )
    }
    names = {}
    for hall in range(1, 531):
        sg = spglib.get_spacegroup_type(hall)
        names.setdefault(sg.number, sg.international_short)
    assert len(names) == 230
    symbols = "// International short symbols in ITA order, from spglib 2.8.0. See public/spglib-license.txt.\n"
    (OUT.parents[1] / "src" / "spacegroups.js").write_text(
        symbols
        + "export default "
        + json.dumps([""] + [names[i] for i in range(1, 231)])
        + ";\n"
    )
    groups = {"MP": {}, "DB": {}, "PX": {}, "nims": [], "variants": {}}
    with gzip.open(OUT / "index.json.gz") as src:
        entries = json.load(src)
    tasks = []
    for mid, _, source, *extra in entries:
        if source == "DB" and mid in nims and extra and extra[-1]:
            groups[source][mid] = nims[mid]
            groups["nims"].append(mid)
        else:
            tasks.append((source, mid, args.cache))
    print("NIMS", len(groups["DB"]), "to resolve", len(tasks), flush=True)
    if not args.offline:
        with ThreadPoolExecutor(max_workers=args.workers) as pool:
            for i, res in enumerate(pool.map(fetch, tasks)):
                if i % 100 == 0:
                    print("Processed", i, flush=True)
    for src, mid, folder in tasks:
        cache = folder / (src + "-" + mid + ".txt")
        if cache.is_file():
            groups[src][mid] = int(cache.read_text())
    # Some old releases include duplicate volume flags. Use their consensus only if unambiguous.
    with gzip.open(OUT / "phonix-info.json.gz") as src:
        info = json.load(src)
    matches = defaultdict(set)
    for e in pq.read_table(args.summary, columns=["mp_id", "spg_number"]).to_pylist():
        if e["spg_number"]:
            matches[e["mp_id"][3:]].add(e["spg_number"])
    for key, (_, old, num) in info.items():
        options = matches[key.split("-")[0]]
        if num or len(options) == 1:
            groups["PX"][key] = num or next(iter(options))
        elif len(options) > 1:
            groups["variants"][key] = sorted(options)
    print({key: len(v) for key, v in groups.items()})
    payload = json.dumps(groups, separators=(",", ":")).encode()
    (OUT / "symmetry.json.gz").write_bytes(gzip.compress(payload, mtime=0))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("summary", type=Path)
    parser.add_argument("nims", type=Path)
    parser.add_argument("cache", type=Path)
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument("--offline", action="store_true")
    build(parser.parse_args())
