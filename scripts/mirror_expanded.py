"""Snapshot compact catalogs and a bounded set of bands for same-origin delivery."""
import gzip
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile

REMOTE = "https://github.com/TMM-Group/Phonon-Studio.git"
RAW = "https://raw.githubusercontent.com/TMM-Group/Phonon-Studio/"
BRANCHES = ["mp40-index", "mp40-priority"] + [
    f"{prefix}-{i}" for prefix in ("mp-harmonic-data", "mp40-data") for i in range(4)
]
MAX_BYTES = 64 * 1024 * 1024


def fetch(sha, path, target):
    subprocess.run(
        ["curl", "-fLsS", "--retry", "2", "--max-time", "60", "-o", str(target),
         f"{RAW}{sha}/{path}"], check=True,
    )


def local_bands(target, branch, sha, rows, budget):
    """Copy only indexed data blobs. Never check out or execute data branch files."""
    priority = branch == "mp40-priority"
    source = "MP40" if branch.startswith("mp40-") else "MPH"
    selected = [k for k, row in rows.items()
                if re.fullmatch(r"\d+", k) and row[3] == f"bands/{k}.json.gz"
                and (priority
                     or (branch.startswith("mp40-data-") and k in {"55", "69"})
                     or (branch.startswith("mp-harmonic-data-") and k in {"945184", "2872104"}))]
    if not selected or not budget:
        return [], 0
    selected.sort(key=int)
    size = 0
    local = []
    dest = target / source
    dest.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        if priority:
            subprocess.run(["git", "init", "-q", tmp], check=True)
            subprocess.run(["git", "-C", tmp, "fetch", "-q", "--depth=1", "--no-tags",
                            REMOTE, sha], check=True, timeout=150)
        for ident in selected:
            path = rows[ident][3]
            try:
                if priority:
                    raw = subprocess.check_output(["git", "-C", tmp, "show", sha + ":" + path])
                else:
                    fetch(sha, path, Path(tmp) / "band")
                    raw = (Path(tmp) / "band").read_bytes()
                if size + len(raw) > budget:
                    continue
                data = json.loads(gzip.decompress(raw))
                bands = data["expandedBands"]
                if not bands["q"] or len(bands["q"]) != len(bands["frequencyTHz"]):
                    raise ValueError("Inconsistent q and frequency counts")
                (dest / (ident + ".json.gz")).write_bytes(raw)
                local.append(ident)
                size += len(raw)
            except Exception as e:
                print("Remote only", branch, ident, str(e)[:120], flush=True)
    return local, size


def snapshot(target):
    target.mkdir(parents=True, exist_ok=True)
    refs = {}
    budget = MAX_BYTES
    for branch in BRANCHES:
        path = target / (branch + ".json.gz")
        try:
            result = subprocess.check_output(
                ["git", "ls-remote", REMOTE, "refs/heads/" + branch], text=True, timeout=45,
            ).split()
            if not result:
                continue
            sha = result[0]
            fetch(sha, "index.json.gz", path)
            index = json.loads(gzip.decompress(path.read_bytes()))
            rows = index["rows"]
            if not isinstance(rows, dict):
                raise ValueError("Invalid index")
            index["revision"] = sha
            index["local"] = []
            try:
                local, used = local_bands(target, branch, sha, rows, budget)
                index["local"] = local
                budget -= used
            except Exception as e:
                print("Remote spectra only", branch, str(e)[:180], flush=True)
            path.write_bytes(gzip.compress(json.dumps(index, separators=(",", ":"),
                                                      ensure_ascii=False).encode(), mtime=0))
            refs[branch] = sha
            print(branch, sha, len(rows), "local", len(index["local"]), flush=True)
        except Exception as e:
            path.unlink(missing_ok=True)
            print("Unavailable", branch, str(e)[:180], flush=True)
    (target / "revisions.json").write_text(json.dumps(refs, sort_keys=True))
    if "GITHUB_OUTPUT" in os.environ:
        with open(os.environ["GITHUB_OUTPUT"], "a") as f:
            print("refs=" + json.dumps(refs, sort_keys=True, separators=(",", ":")), file=f)


if __name__ == "__main__":
    snapshot(Path(sys.argv[1]) / "data/expanded")
