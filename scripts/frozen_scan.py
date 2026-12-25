"""Evaluate a Phonon Studio frozen-mode ZIP with an ASE calculator.

Example from the project root
    python scripts/frozen_scan.py scan.zip --model mace --output energies.csv
Use trusted local weights for NEP, DPA4C or a custom MACE model.
"""

import argparse
import csv
from io import StringIO
import math
from pathlib import Path
import re
from zipfile import ZipFile

from ase.io import read
from predict import get_calculator


def evaluate(archive, calc):
    """Read only known members in memory. Return total eV per frozen supercell."""
    results = []
    reference = None
    with ZipFile(archive) as z:
        def text(name):
            entry = z.getinfo(name)
            if entry.file_size > 4_000_000:
                raise ValueError("Unexpectedly large scan file")
            return z.read(entry).decode("utf-8")

        rows = list(csv.DictReader(StringIO(text("scan.csv"))))
        if not 2 <= len(rows) <= 101:
            raise ValueError("Expected 2 to 101 scan structures")
        for index, row in enumerate(rows):
            frame = row["frame"]
            amp = float(row["amplitude_A"])
            if (not re.fullmatch(r"step_[0-9]{3}", frame)
                    or frame != f"step_{index:03d}" or not math.isfinite(amp)):
                raise ValueError("Invalid scan.csv")
            atoms = read(StringIO(text(frame + "/POSCAR")), format="vasp")
            if reference is None:
                reference = atoms
            elif (atoms.numbers.tolist() != reference.numbers.tolist()) or not (
                atoms.cell == reference.cell
            ).all():
                raise ValueError("Every scan frame must use the same lattice and species")
            atoms.calc = calc
            energy = float(atoms.get_potential_energy())
            if not math.isfinite(energy):
                raise ValueError("Non-finite model energy for " + frame)
            print(f"{frame}  {amp:+.6f} Å  {energy:.10f} eV", flush=True)
            results.append([frame, amp, energy])
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--output", type=Path, default=Path("energies.csv"))
    parser.add_argument("--model", choices=["chgnet", "mace", "nep89", "nep", "dpa4c"],
                        default="chgnet")
    parser.add_argument("--weights", help="Local NEP, DPA4C or MACE model file")
    parser.add_argument("--device", choices=["cpu", "cuda"], default="cpu")
    args = parser.parse_args()
    if args.output.exists():
        parser.error("Output already exists. Choose a new --output file.")
    rows = evaluate(args.archive, get_calculator(args.model, args.weights, args.device))
    with args.output.open("x", newline="", encoding="utf-8") as stream:
        writer = csv.writer(stream)
        writer.writerow(["frame", "amplitude_A", "energy_eV", "model"])
        for row in rows:
            writer.writerow([*row, args.model])
    print(f"Saved {args.output} with {len(rows)} fixed-cell total energies.")


if __name__ == "__main__":
    main()
