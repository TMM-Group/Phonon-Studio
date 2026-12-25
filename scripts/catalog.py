"""Refresh public indexes and link records to the original rights notices."""
import csv
import gzip
import json
import re
from io import TextIOWrapper
from pathlib import Path
from urllib.request import urlopen

BASE = "https://henriquemiranda.github.io/phononwebsite/data/"
NIMS = "https://raw.githubusercontent.com/atztogo/phonondb/main/mdr/phonondb/README.md"
MANIFEST = "https://phonix-db.org/ver2026.03.28.1/tar/manifest.csv"
OUT = Path(__file__).resolve().parents[1] / "public/data"


def fetch(path):
    with urlopen(BASE + path, timeout=60) as response:
        return json.load(response)


def write(name, records):
    payload = json.dumps(records, separators=(",", ":")).encode()
    (OUT / (name + ".json.gz")).write_bytes(gzip.compress(payload, mtime=0))
    print(name, len(records))


def build(mp, ph, directory):
    pairs = re.findall(
        r"^\| (\d+) .*?mdr\.nims\.go\.jp/concern/datasets/([a-z0-9]+)",
        directory, re.MULTILINE,
    )
    nims = dict(pairs)
    if not pairs or len(nims) != len(pairs):
        raise ValueError("Review the NIMS directory format or ambiguous links")
    records = [
        [str(e["id"]), re.sub(r"(?<![0-9])1(?![0-9])", "", e["name"]), "MP"]
        for e in mp
        # These two legacy index entries had no corresponding MP AWS DFPT object.
        if str(e["id"]) not in {"20450", "567841"}
    ]
    for entry in ph:
        mpid = str(entry["id"])
        if entry["file"] == f"mp-{mpid}.json.gz":
            records.append([mpid, entry["name"], "DB", None, None, nims.get(mpid)])
    print("Matched NIMS records", sum(len(r) == 6 and bool(r[5]) for r in records))
    write("index", records)


def phonix(rows):
    write("phonix", [[r["public_id"][3:], r["calc_type"]] for r in rows])


if __name__ == "__main__":
    with urlopen(NIMS, timeout=90) as response:
        directory = response.read().decode()
    build(fetch("mpdb/models.json"), fetch("phonondb2017/models.json"), directory)
    with urlopen(MANIFEST, timeout=90) as response:
        phonix(csv.DictReader(TextIOWrapper(response)))
