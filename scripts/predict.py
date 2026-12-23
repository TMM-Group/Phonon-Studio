"""Compute finite-displacement phonons for an ordered, periodic 3D structure."""
import argparse
from pathlib import Path
import numpy as np
from ase import Atoms
from ase.io import read
from chgnet.model.dynamics import CHGNetCalculator
from phonopy import Phonopy
from phonopy.structure.atoms import PhonopyAtoms


def calculate(atoms, repeat, calculator, primitive="auto", displacement=0.015):
    unit = PhonopyAtoms(symbols=atoms.get_chemical_symbols(), cell=atoms.cell.array,
                       scaled_positions=atoms.get_scaled_positions())
    phonon = Phonopy(unit, [repeat]*3, primitive_matrix=primitive)
    phonon.generate_displacements(distance=displacement, is_plusminus=True)
    forces = []
    for cell in phonon.supercells_with_displacements:
        current = Atoms(symbols=cell.symbols, cell=cell.cell, pbc=True,
                        scaled_positions=cell.scaled_positions, calculator=calculator)
        f = current.get_forces()
        forces.append(f - f.mean(axis=0))
    phonon.forces = np.asarray(forces)
    phonon.produce_force_constants(calculate_full_force_constants=True)
    phonon.symmetrize_force_constants()
    return phonon


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('structure', type=Path, help='Relaxed POSCAR or ordered CIF')
    parser.add_argument('--repeat', type=int, default=3, choices=range(2, 9))
    parser.add_argument('--points', type=int, default=51)
    parser.add_argument('--output', default='band.yaml')
    args = parser.parse_args()
    atoms = read(args.structure)
    if not atoms.pbc.all() or atoms.cell.rank != 3:
        parser.error('An ordered three-dimensional periodic cell is required.')
    ph = calculate(atoms, args.repeat, CHGNetCalculator())
    ph.auto_band_structure(npoints=args.points, with_eigenvectors=True)
    ph.write_yaml_band_structure(filename=args.output)
    print(f'Wrote {args.output}. No relaxation or non-analytical correction. Check convergence.')


if __name__ == '__main__':
    main()
