"""Reproduce the legacy fit of strain-dependent compact harmonic force constants to CHGNet forces."""
import gzip
import json
from pathlib import Path
import numpy as np
from ase import Atoms
from ase.build import bulk
from chgnet.model.dynamics import CHGNetCalculator
from predict import calculate

OUT = Path(__file__).resolve().parents[1] / 'public' / 'data'
TRAIN = np.arange(-3, 4, dtype=float)
TEST = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5]
CRYSTALS = {
    'Si': bulk('Si', 'diamond', a=5.431),
    'GaAs': bulk('GaAs', 'zincblende', a=5.653),
    'BaTiO3': Atoms('BaTiOOO', cell=[4]*3, pbc=True,
                    scaled_positions=[[0,0,0],[.5,.5,.5],[0,.5,.5],[.5,0,.5],[.5,.5,0]])
}


def fit(name, base, calc):
    cubic = name == 'BaTiO3'
    labels = 'GXMGRX' if cubic else 'GXWKG LU'.replace(' ', '')
    nodes = ([(0,0,0),(0,.5,0),(.5,.5,0),(0,0,0),(.5,.5,.5),(0,.5,0)] if cubic else
             [(0,0,0),(.5,0,.5),(.5,.25,.75),(.375,.375,.75),(0,0,0),(.5,.5,.5),(.625,.25,.625)])
    path = np.vstack([np.linspace(a,b,25) for a,b in zip(nodes, nodes[1:])])
    def sample(strain):
        print(name, strain, flush=True)
        atoms = base.copy()
        atoms.set_cell(base.cell * (1 + strain/100), scale_atoms=True)
        return calculate(atoms, 3, calc, primitive='P')
    training = [sample(s) for s in TRAIN]
    ph = training[3]
    prim = ph.primitive
    fc = np.array([p.force_constants for p in training])
    coeff = np.polynomial.polynomial.polyfit(TRAIN, fc.reshape(len(TRAIN),-1), 3)
    differences = []
    for strain in TEST:
        ref = sample(strain)
        expected = ref.run_qpoints(path).frequencies
        ref.force_constants = np.polynomial.polynomial.polyval(strain, coeff).reshape(fc.shape[1:])
        actual = ref.run_qpoints(path).frequencies
        differences.extend(abs(actual-expected).flatten())
    print('Test MAE',np.mean(differences), 'max',np.max(differences), flush=True)
    sv, multi = prim.get_smallest_vectors()
    data = dict(name=name, formula=name, natoms=len(prim), atom_types=prim.symbols,
                lattice=prim.cell.tolist(), atom_pos_red=prim.scaled_positions.tolist(),
                qpoints=path.tolist(), line_breaks=[[i,i+25] for i in range(0,len(path),25)],
                highsym_qpts=[[i*25 if i < len(nodes)-1 else len(path)-1, 'Γ' if l=='G' else l]
                              for i,l in enumerate(labels)],
                mae=float(np.mean(differences)), max_error=float(np.max(differences)),
                coeff=coeff.reshape((4,*fc.shape[1:]))[:,prim.p2s_map].round(12).tolist(),
                dynamical_matrix=dict(format='phonopy-dynamical-matrix-v1', acoustic_sum_rule='off',
                    primitive_natoms=len(prim), supercell_natoms=len(ph.supercell),
                    frequency_conversion_factor=ph.unit_conversion_factor,
                    masses=prim.masses.tolist(), shortest_vectors=sv.tolist(),
                    multiplicity=multi.tolist(), s2pp_map=[int(prim.p2p_map[i]) for i in prim.s2p_map]))
    with gzip.open(OUT / f'{name}-model.json.gz','wt') as stream:
        json.dump(data, stream, separators=(',',':'))


if __name__ == '__main__':
    calculator = CHGNetCalculator(use_device='cpu')
    for key, atoms in CRYSTALS.items():
        fit(key, atoms, calculator)
