"""Cache selected public viewer files. For bulk imports use signed-in archives."""
import gzip
import json
from pathlib import Path
from urllib.request import urlopen, Request

BASE = "https://phonix-db.org/ver2026.03.28.1/files/data_0000001-0001000/"
EXAMPLES = {"7": "S", "14": "Se", "19": "Te", "19-volrelax": "Te", "24": "C", "25": "N2", "25-volrelax": "N2", "149": "Si"}
OUT = Path(__file__).resolve().parents[1] / "public" / "data" / "phonix"


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    errors = 0
    for key, formula in EXAMPLES.items():
        target = OUT / f"mp-{key}.json.gz"
        if target.exists():
            continue
        url = f"{BASE}mp-{key}/harmonic/{formula}.json"
        try:
            with urlopen(Request(url, headers={"Origin": "https://tmm-group.github.io"}), timeout=14) as response:
                raw = response.read(24_000_001)
                print("Public file", key, "CORS", response.headers.get('Access-Control-Allow-Origin'), flush=True)
            if len(raw) > 24_000_000:
                raise ValueError("Large file. Open it as a local import.")
            parsed = json.loads(raw)
            assert parsed['qpoints'] and parsed['vectors'] and parsed['eigenvalues']
            target.write_bytes(gzip.compress(raw, mtime=0))
            print("Cached", key, formula, len(raw), flush=True)
            errors = 0
        except (OSError, KeyError, ValueError, AssertionError) as error:
            print("Skipped", key, error, flush=True)
            errors += 1
            if errors >= 2:
                print("Source unavailable. Keeping existing samples.")
                break
    ready = [key for key in EXAMPLES if (OUT / f"mp-{key}.json.gz").exists()]
    (OUT / 'available.json').write_text(json.dumps(ready))


if __name__ == "__main__":
    main()
