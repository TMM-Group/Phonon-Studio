"""Run from the repository root with python3 -m unittest discover -s tests."""

import gzip
import hashlib
import io
import json
import runpy
import tarfile
import tempfile
import unittest
from pathlib import Path

build = runpy.run_path(
    str(Path(__file__).resolve().parents[1] / "scripts/build_phonix_bands.py")
)["build"]


def archive(items):
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz") as tar:
        for name, data in items:
            entry = tarfile.TarInfo(name)
            entry.size = len(data)
            tar.addfile(entry, io.BytesIO(data))
    return buf.getvalue()


def material(source, volume, row="1 10 11 12", sg=225, kind="harm"):
    data = {
        "relaxation/relax.yaml": f"volume_relaxation: {volume}\nspg_after: {sg}\n".encode(),
        "structures/relaxed/POSCAR.prim": (
            b"Al\n2\n1 0 0\n0 1 0\n0 0 1\nAl\n1\nDirect\n0.50 -0.25 0.0\n"
        ),
        "harmonic/Al.bands": (
            f"# GAMMA X\n# 0.0 1.0\n# k-axis, Eigenvalues [cm^-1]\n0 -1 0 0\n{row}\n"
        ).encode(),
        "gruneisen/Al.bands": b"ignore",
    }
    if kind == "kappa":
        data["kappa/Al.kl"] = b"ignore"
    return f"data_1-1000/mp-{source}.tar.gz", archive(
        [(f"mp-{source}/{name}", value) for name, value in data.items()]
    )


class ArchiveTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name)
        self.batch = root / "data_0000001-0001000.tar.gz"
        self.out = root / "build"
        self.catalog = root / "metadata.json.gz"
        self.catalog.write_bytes(
            gzip.compress(b'[["149","harm"],["149-volrelax","kappa"]]')
        )

    def generate(self, *materials):
        raw = archive(materials)
        self.batch.write_bytes(raw)
        return build(
            self.batch, self.out, self.catalog, hashlib.sha256(raw).hexdigest()
        )

    def test_label_from_actual_volume_not_suffix(self):
        audit = self.generate(
            material("149", 1, kind="kappa"),
            material("149-2", 0),
            material("111", 1),
            material("149-3", 0),
        )
        self.assertEqual(audit["duplicates"], {"149": ["149-2", "149-3"]})
        self.assertEqual(
            json.loads((self.out / "bands.json").read_bytes()),
            {
                "149-volrelax": ["149", 225, "kappa"],
                "149": ["149-2", 225, "harm"],
            },
        )
        self.assertEqual(
            json.loads((self.out / "archive-only.json").read_bytes()),
            {"111-volrelax": ["111", 225, "harm"]},
        )
        raw = json.loads(gzip.decompress((self.out / "149.json.gz").read_bytes()))
        self.assertEqual(raw["cell"]["pos"], [[0.5, 0.75, 0]])
        self.assertEqual(raw["cell"]["lattice"][0], [2, 0, 0])
        self.assertEqual(raw["archiveBands"]["frequencies"][0], [-1, 0, 0])
        self.assertEqual(raw["archiveBands"]["labels"], [[0, "GAMMA"], [1, "X"]])

    def test_conflicts_and_malformed_data_fail_closed(self):
        audit = self.generate(
            material("149", 0),
            material("149-2", 0, "1 10 20 30"),
            material("149-3", 0),
            material("9", 2),
            material("12", 0, "1 10 11"),
            material("19", 0, "1 10 11 nan"),
            material("20", 1, sg=231),
            material("21", "0\nvolume_relaxation: 1"),
        )
        self.assertEqual(audit["conflicts"], {"149": ["149", "149-2", "149-3"]})
        self.assertEqual(set(audit["rejected"]), {"9", "12", "19", "20", "21"})
        self.assertFalse(any(self.out.glob("*.json.gz")))

    def test_single_material_and_wrong_id(self):
        name, raw = material("149-2", 1)
        src = self.out.parent / Path(name).name
        src.write_bytes(raw)
        audit = build(src, self.out, self.catalog)
        self.assertEqual(audit["changedKind"], ["149-volrelax"])
        self.assertEqual(
            json.loads((self.out / "bands.json").read_bytes()),
            {"149-volrelax": ["149-2", 225, "harm"]},
        )
        wrong = src.with_name("mp-1.tar.gz")
        wrong.write_bytes(raw)
        with self.assertRaisesRegex(ValueError, "Mismatched material ID"):
            build(wrong, self.out.parent / "wrong", self.catalog)

    def test_verify_before_writing_and_prevent_mixed_batches(self):
        self.batch.write_bytes(archive([material("149", 0)]))
        with self.assertRaisesRegex(ValueError, "SHA-256"):
            build(self.batch, self.out, self.catalog, "0" * 64)
        self.assertFalse(self.out.exists())
        build(self.batch, self.out, self.catalog)
        with self.assertRaisesRegex(ValueError, "empty output"):
            build(self.batch, self.out, self.catalog)


if __name__ == "__main__":
    unittest.main()
