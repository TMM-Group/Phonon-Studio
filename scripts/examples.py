"""Generate the browser's tabulated ML force constants. No weights are redistributed."""

import argparse
import gzip
import json
from pathlib import Path

import numpy as np
from ase import Atoms
from ase.build import bulk
from predict import calculate, get_calculator

OUT = Path(__file__).resolve().parents[1] / "public" / "data" / "models"
GRID = range(-3, 4)
PEROVSKITES = {"BaTiO3": 4.000, "SrTiO3": 3.905, "PbTiO3": 3.970, "KTaO3": 3.989}
CRYSTALS = {
    "Si": bulk("Si", "diamond", a=5.431),
    "GaAs": bulk("GaAs", "zincblende", a=5.653),
    "MgO": bulk("MgO", "rocksalt", a=4.212),
    "C": bulk("C", "diamond", a=3.567),
    "Ge": bulk("Ge", "diamond", a=5.658),
    "SiC": bulk("SiC", "zincblende", a=4.360),
    "NaCl": bulk("NaCl", "rocksalt", a=5.640),
    "Al": bulk("Al", "fcc", a=4.050),
    "Cu": bulk("Cu", "fcc", a=3.615),
    "GaN": bulk("GaN", "wurtzite", a=3.189, c=5.185, u=0.377),
    "AlN": bulk("AlN", "wurtzite", a=3.112, c=4.982, u=0.382),
    "ZnO": bulk("ZnO", "wurtzite", a=3.250, c=5.207, u=0.382),
    **{
        key: Atoms(
            key,
            cell=[a] * 3,
            pbc=True,
            scaled_positions=[
                [0, 0, 0],
                [0.5, 0.5, 0.5],
                [0, 0.5, 0.5],
                [0.5, 0, 0.5],
                [0.5, 0.5, 0],
            ],
        )
        for key, a in PEROVSKITES.items()
    },
}


def tabulate(model, name, calc):
    atoms = CRYSTALS[name]
    labels = (
        "GXMGRX"
        if name in PEROVSKITES
        else "GMKGALHA"
        if name in ["GaN", "ZnO", "AlN"]
        else "GXWKGLU"
    )
    points = atoms.cell.bandpath(npoints=0).special_points
    nodes = [points[s] for s in labels]
    path = np.vstack([np.linspace(a, b, 25) for a, b in zip(nodes, nodes[1:])])
    samples = []
    reference = []
    for strain in GRID:
        cell = atoms.copy()
        cell.set_cell(atoms.cell * (1 + strain / 100), scale_atoms=True)
        ph = calculate(cell, 3, calc, primitive="P")
        if strain == 0:
            base = ph
        samples.append(ph.force_constants[ph.primitive.p2s_map].round(10).tolist())
        reference.append(
            ph.run_qpoints(path[[0, 13, 25, 42, -1]]).frequencies.round(7).tolist()
        )
    prim = base.primitive
    sv, multi = prim.get_smallest_vectors()
    data = dict(
        name=name,
        formula=name,
        model=model,
        atom_types=prim.symbols,
        lattice=prim.cell.tolist(),
        atom_pos_red=prim.scaled_positions.tolist(),
        qpoints=path.tolist(),
        line_breaks=[[i, i + 25] for i in range(0, len(path), 25)],
        highsym_qpts=[
            [i * 25 if i < len(nodes) - 1 else len(path) - 1, "Γ" if l == "G" else l]
            for i, l in enumerate(labels)
        ],
        strains=list(GRID),
        samples=samples,
        check_frequencies=reference,
        dynamical_matrix=dict(
            format="phonopy-dynamical-matrix-v1",
            acoustic_sum_rule="off",
            primitive_natoms=len(prim),
            supercell_natoms=len(base.supercell),
            frequency_conversion_factor=base.unit_conversion_factor,
            masses=prim.masses.tolist(),
            shortest_vectors=sv.tolist(),
            multiplicity=multi.tolist(),
            s2pp_map=[int(prim.p2p_map[i]) for i in prim.s2p_map],
        ),
    )
    payload = json.dumps(data, separators=(",", ":"), allow_nan=False).encode()
    (OUT / f"{model}-{name}.json.gz").write_bytes(gzip.compress(payload, mtime=0))
    print("Saved", model, name, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("model", choices=["chgnet", "mace", "nep89", "dpa4c"])
    parser.add_argument("--weights")
    parser.add_argument(
        "--crystals", nargs="+", choices=CRYSTALS, default=list(CRYSTALS)
    )
    args = parser.parse_args()
    calculator = get_calculator(args.model, args.weights)
    OUT.mkdir(parents=True, exist_ok=True)
    for name in args.crystals:
        tabulate(args.model, name, calculator)
