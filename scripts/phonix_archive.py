"""Build the formula and DOS indexes from the Phonix v2026.03.28 summary.

Use build_phonix_bands.py to index the full archive independently.
Summary IDs are only unique within the summary and can identify different
volume settings in the full archive.
Use (MP ID, volume relaxation) only for unique matches. Never infer the
relaxation from a "-2" suffix. In particular its meaning varies by material.
"""

import argparse
import gzip
import hashlib
import json
from collections import Counter, defaultdict
from math import gcd, isfinite
from pathlib import Path

import pyarrow.parquet as pq

OUT = Path(__file__).resolve().parents[1] / "public" / "data"
SUMMARY = "d82d14eeb74bdb121cb562bc438ecfa2ac236fe9f5223a7b64eaf01549ced505"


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


def run(summary):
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
        # This ID belongs to phonix-summary. Do not use it for file lookups.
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


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("summary", type=Path)
    args = parser.parse_args()
    run(args.summary)
