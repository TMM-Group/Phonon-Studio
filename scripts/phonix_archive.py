"""Match Phonix formulas and index the openly distributed 2026.03.28 archive.

The published .1 catalog and the older release are different calculations.
Use (MP ID, volume relaxation) only for unique matches. Never infer the
relaxation from a "-2" suffix. In particular its meaning varies by material.
"""

import argparse
import gzip
import hashlib
import io
import json
import tarfile
from collections import Counter, defaultdict
from math import gcd, isfinite
from pathlib import Path

import pyarrow.parquet as pq

OUT = Path(__file__).resolve().parents[1] / "public" / "data"
SUMMARY = "d82d14eeb74bdb121cb562bc438ecfa2ac236fe9f5223a7b64eaf01549ced505"
FIRST = "3addadbf55c1d70a82b1cb168530cb8bda26f3d493678720a26d181bb8c772b7"


def dump(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    data = json.dumps(data, separators=(",", ":"), allow_nan=False).encode()
    path.write_bytes(gzip.compress(data, mtime=0))


def validate(path, sha):
    with open(path, "rb") as src:
        if hashlib.file_digest(src, "sha256").hexdigest() != sha:
            raise ValueError(
                "Unexpected input checksum. Verify the release and license."
            )


def normalized(symbols):
    counts = Counter(symbols)
    divisor = gcd(*counts.values())
    return "".join(
        k + (str(v // divisor) if v > divisor else "") for k, v in counts.items()
    )


def bands(raw):
    lines = raw.decode().strip().splitlines()
    labels = lines[0].split()[1:]
    offsets = list(map(float, lines[1].split()[1:]))
    rows = [
        list(map(float, r.split()))
        for r in lines
        if r.strip() and not r.lstrip().startswith("#")
    ]
    if (
        not rows
        or len(labels) != len(offsets)
        or not all(len(r) == len(rows[0]) for r in rows)
    ):
        raise ValueError("Unsupported band path")
    indices = []
    for label, offset in zip(labels, offsets):
        i = min(range(len(rows)), key=lambda i: abs(rows[i][0] - offset))
        if abs(rows[i][0] - offset) > 1e-4:
            raise ValueError("Missing path node")
        indices.append([i, label])
    return dict(
        x=[r[0] for r in rows], frequencies=[r[1:] for r in rows], labels=indices
    )


def extract(batch):
    validate(batch, FIRST)
    from ase.io import read

    result, cells = {}, {}
    with tarfile.open(batch, mode="r|gz", bufsize=1024 * 1024) as bundle:
        for f in bundle:
            if not f.isfile() or not f.name.endswith(".tar.gz"):
                continue
            key = Path(f.name).name[:-7]
            with tarfile.open(fileobj=bundle.extractfile(f), mode="r|gz") as item:
                for m in item:
                    if m.isfile() and m.name.endswith(
                        "/structures/relaxed/POSCAR.prim"
                    ):
                        atom = read(
                            io.StringIO(item.extractfile(m).read().decode()),
                            format="vasp",
                        )
                        cells[key] = dict(
                            types=atom.get_chemical_symbols(),
                            pos=atom.get_scaled_positions().round(10).tolist(),
                            lattice=atom.cell.array.round(10).tolist(),
                        )
                    if (
                        m.isfile()
                        and "/harmonic/" in m.name
                        and m.name.endswith(".bands")
                    ):
                        try:
                            result[key] = bands(item.extractfile(m).read())
                        except ValueError as err:
                            print(key, err)
                        break
    return result, cells


def run(summary, batch):
    validate(summary, SUMMARY)
    tab = pq.read_table(
        summary,
        columns=[
            "mp_id",
            "formula",
            "unique_id",
            "volume_relaxation",
            "phfreq[cm^-1]",
            "phdos[a.u.]",
            "spg_number",
            "structure",
        ],
    )
    names = {}
    candidates = defaultdict(list)
    for entry in tab.to_pylist():
        key = entry["mp_id"][3:]
        if entry["formula"]:
            names[key] = entry["formula"]
        elif entry["structure"]:
            names.setdefault(key, normalized(json.loads(entry["structure"])["symbols"]))
        if entry["phdos[a.u.]"] and entry["phfreq[cm^-1]"]:
            candidates[
                key + ("-volrelax" if entry["volume_relaxation"] else "")
            ].append(entry)
    with gzip.open(OUT / "index.json.gz", "rt") as src:
        index = json.load(src)
    for key, formula, *_ in index:
        names.setdefault(key, formula)
    with gzip.open(OUT / "phonix.json.gz", "rt") as src:
        catalog = json.load(src)
    data = defaultdict(dict)
    info = {}
    for key, _ in catalog:
        e = candidates[key][0] if len(candidates[key]) == 1 else None
        formula = names[key.split("-")[0]]
        if not formula:
            raise ValueError("Missing formula for " + key)
        info[key] = [formula, None, None]
        if not e:
            continue
        x, y = [json.loads(e[k]) for k in ["phfreq[cm^-1]", "phdos[a.u.]"]]
        if len(x) != len(y) or len(x) < 2 or not all(map(isfinite, x + y)):
            continue
        step = (x[-1] - x[0]) / (len(x) - 1)
        if any(abs(v - x[0] - i * step) > 1e-5 for i, v in enumerate(x)):
            continue
        source_id = e["unique_id"][3:]
        info[key] = [formula, source_id, e["spg_number"]]
        data[int(key.split("-")[0]) % 32][key] = [
            round(x[0], 6),
            round(step, 8),
            [float(f"{v:.6g}") for v in y],
        ]
    dump(OUT / "phonix-info.json.gz", info)
    for shard, rows in data.items():
        dump(OUT / "dos" / f"{shard}.json.gz", rows)
    print("Formula rows", len(info), "DOS", sum(map(len, data.values())))
    if batch:
        table, cells = extract(batch)
        structures = {}
        groups = defaultdict(dict)
        for key, (_, old, _) in info.items():
            if old and "mp-" + old in table:
                entry = table["mp-" + old]
                cell = cells.get("mp-" + old)
                if cell and len(cell["types"]) * 3 == len(entry["frequencies"][0]):
                    structures[key] = cell
                groups[int(key.split("-")[0]) % 32][key] = entry
        print("Relaxed structures", len(structures))
        dump(OUT / "bands" / "cells.json.gz", structures)
        for shard, rows in groups.items():
            dump(OUT / "bands" / f"{shard}.json.gz", rows)
        ready = sorted(k for rows in groups.values() for k in rows)
        (OUT / "bands" / "available.json").write_text(json.dumps(ready))
        print("Archive band records", len(ready), ready[:10])


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("summary", type=Path)
    parser.add_argument("--batch", type=Path)
    args = parser.parse_args()
    run(args.summary, args.batch)
