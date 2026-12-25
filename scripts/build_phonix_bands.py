"""Build static dispersions from the Phonix v2026.03.28 full archive.

    python3 scripts/build_phonix_bands.py data_0000001-0001000.tar.gz \
        --out build/first --sha256 3addadbf55c1d70a82b1cb168530cb8bda26f3d493678720a26d181bb8c772b7

Use a fresh output directory for each batch. A single mp-N[-I].tar.gz is
also supported. For batches, pass the LFS SHA-256 from phonix-db/phonix-full.
Only bands.json matches the Studio catalog. archive-only.json keeps older
variants separate. Both index <key>.json.gz in this directory. See audit.json
for provenance, conflicts, and duplicates. IDs in the separate summary
parquet are not reliable keys into the full tar files.

Python 3.11 or later, no external dependencies. Streams compressed members without extracting
untrusted paths. Only positive-scale, direct-coordinate Phonix VASP 5
primitive cells and harmonic ALAMODE frequencies in cm^-1 are supported.
"""

import argparse
import gzip
import hashlib
import json
import math
import re
import tarfile
import tempfile
import zlib
from pathlib import Path

CATALOG = Path(__file__).resolve().parents[1] / "public/data/phonix.json.gz"
MATERIAL = re.compile(r"mp-([1-9]\d*(?:-\d+)?)\.tar\.gz")
LIMIT = 32 * 1024**2


def require(condition, message):
    if not condition:
        raise ValueError(message)


def scalar(yaml, key):
    # Read only the two documented top-level integer fields. Fail closed if
    # they are missing, duplicated, or encoded in an unexpected way.
    values = [
        line.split(":", 1)[1].strip() for line in yaml if line.startswith(key + ":")
    ]
    require(len(values) == 1 and values[0].isdigit(), f"Invalid {key}")
    return int(values[0])


def primitive(raw):
    lines = raw.decode().splitlines()
    require(len(lines) >= 9, "Incomplete POSCAR")
    scale = float(lines[1])
    require(math.isfinite(scale) and scale > 0, "Unsupported POSCAR scale")
    lattice = [[float(v) * scale for v in line.split()] for line in lines[2:5]]
    require(all(len(row) == 3 for row in lattice), "Invalid lattice")
    a, b, c = lattice
    det = sum(a[i] * (b[i - 2] * c[i - 1] - b[i - 1] * c[i - 2]) for i in range(3))
    require(math.isfinite(det) and abs(det) > 1e-10, "Singular lattice")
    symbols = lines[5].split()
    counts = [int(v) for v in lines[6].split()]
    require(
        symbols
        and len(symbols) == len(counts)
        and all(re.fullmatch("[A-Z][a-z]?", s) for s in symbols)
        and min(counts) > 0,
        "Invalid POSCAR species",
    )
    start = 8 if lines[7].strip().lower().startswith("s") else 7
    require(lines[start].strip().lower().startswith("d"), "Expected direct coordinates")
    n = sum(counts)
    require(len(lines) >= start + 1 + n, "Missing sites")
    pos = []
    for line in lines[start + 1 : start + 1 + n]:
        xyz = [float(v) for v in line.split()[:3]]
        require(len(xyz) == 3 and all(map(math.isfinite, xyz)), "Invalid site")
        pos.append([round(x % 1, 10) % 1 for x in xyz])
    types = [s for s, count in zip(symbols, counts) for _ in range(count)]
    return {
        "types": types,
        "pos": pos,
        "lattice": [[round(v, 10) for v in row] for row in lattice],
    }


def dispersion(raw, branches):
    lines = raw.decode().strip().splitlines()
    require(
        len(lines) > 3
        and all(line.startswith("#") for line in lines[:3])
        and "[cm^-1]" in lines[2],
        "Missing cm^-1 ALAMODE header",
    )
    labels = lines[0][1:].split()
    offsets = [float(v) for v in lines[1][1:].split()]
    require(labels and len(labels) == len(offsets), "Missing path labels")
    x, freq = [], []
    for line in lines[3:]:
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        row = list(map(float, line.split()))
        require(
            len(row) == branches + 1 and all(map(math.isfinite, row)),
            "Expected one distance and 3N finite frequencies",
        )
        require(not x or row[0] >= x[-1], "Invalid path order")
        x.append(row[0])
        freq.append(row[1:])
    require(len(x) >= 2 and x[-1] > x[0], "Empty dispersion")
    nodes = []
    for label, offset in zip(labels, offsets):
        i = min(range(len(x)), key=lambda j: abs(x[j] - offset))
        require(abs(x[i] - offset) <= 1e-4, "Missing path node")
        nodes.append([i, label])
    return {"x": x, "frequencies": freq, "labels": nodes}


def record(stream, source_id):
    """Use the actual calculation's volume setting, never its suffix."""
    files = {}
    kind = "harm"
    prefix = "mp-" + source_id + "/"
    with gzip.GzipFile(fileobj=stream) as gz:
        with tarfile.open(fileobj=gz, mode="r|", bufsize=256 * 1024) as inner:
            for member in inner:
                if not member.isfile():
                    continue
                require(member.name.startswith(prefix), "Mismatched material ID")
                name = member.name[len(prefix) :]
                if name.startswith("kappa/"):
                    kind = "kappa"
                if re.fullmatch(r"harmonic/[^/]+\.bands", name):
                    key = "bands"
                elif name in (
                    "relaxation/relax.yaml",
                    "structures/relaxed/POSCAR.prim",
                ):
                    key = name.rsplit("/", 1)[1]
                else:
                    continue
                require(key not in files and 0 < member.size <= LIMIT, f"Invalid {key}")
                files[key] = inner.extractfile(member).read()
        # Consume through the gzip trailer so corrupt members fail their CRC.
        while gz.read(1024 * 1024):
            pass
    require(len(files) == 3, "Missing relaxation, primitive cell, or bands")
    yaml = files["relax.yaml"].decode().splitlines()
    volume = scalar(yaml, "volume_relaxation")
    sg = scalar(yaml, "spg_after")
    require(volume in (0, 1) and 1 <= sg <= 230, "Invalid relaxation flags")
    key = source_id.split("-")[0] + ("-volrelax" if volume else "")
    cell = primitive(files["POSCAR.prim"])
    bands = dispersion(files["bands"], len(cell["types"]) * 3)
    return key, [source_id, sg, kind], {"archiveBands": bands, "cell": cell}


def encode(value):
    return json.dumps(value, separators=(",", ":"), allow_nan=False).encode()


def build(batch, output, catalog=CATALOG, sha256=None):
    with gzip.open(catalog, "rt") as f:
        current = dict(json.load(f))
    with batch.open("rb") as f:
        sha = hashlib.file_digest(f, "sha256").hexdigest()
    if sha256:
        require(sha == sha256.lower(), "Input SHA-256 mismatch")
    require(
        not output.exists() or (output.is_dir() and not any(output.iterdir())),
        "Select an empty output directory",
    )
    output.parent.mkdir(parents=True, exist_ok=True)
    metadata, fingerprints, sources, rejected = {}, {}, {}, {}
    with tempfile.TemporaryDirectory(dir=output.parent) as temp:
        target = Path(temp)

        def add(stream, source_id):
            try:
                key, info, obj = record(stream, source_id)
            except (
                ValueError,
                EOFError,
                tarfile.TarError,
                gzip.BadGzipFile,
                zlib.error,
            ) as exc:
                rejected[source_id] = str(exc)
                return
            raw = encode(obj)
            fingerprint = hashlib.sha256(raw).hexdigest()
            path = target / (key + ".json.gz")
            sources.setdefault(key, []).append(source_id)
            if key in fingerprints:
                if (fingerprint, info[1:]) != fingerprints[key]:
                    # Never select one of several different results for a single key.
                    path.unlink(missing_ok=True)
                    metadata.pop(key, None)
                return
            fingerprints[key] = fingerprint, info[1:]
            metadata[key] = info
            path.write_bytes(gzip.compress(raw, compresslevel=6, mtime=0))

        if single := MATERIAL.fullmatch(batch.name):
            with batch.open("rb") as stream:
                add(stream, single[1])
        else:
            with gzip.open(batch, "rb") as gz:
                with tarfile.open(fileobj=gz, mode="r|", bufsize=1024 * 1024) as outer:
                    for item in outer:
                        match = MATERIAL.fullmatch(Path(item.name).name)
                        if item.isfile() and match:
                            add(outer.extractfile(item), match[1])
                while gz.read(1024 * 1024):
                    pass
        require(
            sources, f"No readable materials. Rejections: {list(rejected.items())[:3]}"
        )
        keep = {k: v for k, v in metadata.items() if k in current}
        extra = {k: v for k, v in metadata.items() if k not in current}
        audit = {
            "source": "https://huggingface.co/datasets/phonix-db/phonix-full",
            "version": "v2026.03.28",
            "sha256": sha,
            "batch": batch.name,
            "citation": "M. Ohnishi et al. (2026) https://doi.org/10.1038/s41524-026-02033-w",
            "license": "https://creativecommons.org/licenses/by/4.0/",
            "processing": "Exported static cell and harmonic frequencies. No mode vectors. Predates the Born charge correction.",
            "matched": len(keep),
            "archiveOnly": len(extra),
            "rejected": rejected,
            "duplicates": {
                k: v for k, v in sources.items() if k in metadata and len(v) > 1
            },
            "conflicts": {k: v for k, v in sources.items() if k not in metadata},
            "changedKind": [k for k, v in keep.items() if current[k] != v[2]],
        }
        for name, obj in (("bands", keep), ("archive-only", extra), ("audit", audit)):
            (target / (name + ".json")).write_bytes(encode(obj))
        target.chmod(0o755)
        target.replace(output)
    return audit


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("batch", type=Path)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--catalog", default=CATALOG, type=Path)
    parser.add_argument("--sha256", help="Expected SHA-256 of the compressed input")
    args = parser.parse_args()
    print(json.dumps(build(args.batch, args.out, args.catalog, args.sha256), indent=2))
