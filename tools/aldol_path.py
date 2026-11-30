"""Compute the aldol step shown on the back of evidence card 4, and write it to data/aldol_path.json.

The step is the textbook's own aldol example (OpenStax Organic Chemistry, Section 23.1): the enolate of acetaldehyde
adds to a second acetaldehyde, carbon to carbon, and gives the alkoxide of 3-hydroxybutanal ("aldol"). The new
chirality centre, C3 of the product, forms on whichever face of the flat C=O the enolate reaches, so the two faces give
the two mirror images. The game shows this path and its mirror image side by side.

Method: GFN2-xTB (the tblite package) with ALPB implicit water where tblite offers it, through ASE. A relaxed scan of
the new C-C distance from 3.0 to 1.55 Angstrom; at each step every other coordinate is optimized. Then the product is
optimized freely. The frames are aligned to one another so the animation does not drift or spin.

This is a teaching picture of one reaction coordinate, not a transition-state search or a measured path.

    python3 -m venv venv && venv/bin/pip install tblite ase
    venv/bin/python tools/aldol_path.py            # prints a summary
    venv/bin/python tools/aldol_path.py --write    # also rewrites data/aldol_path.json
"""

import argparse
import json
import os

import numpy as np
from ase import Atoms
from ase.constraints import FixBondLength
from ase.optimize import BFGS
from tblite.ase import TBLite

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'data', 'aldol_path.json')
HARTREE_KJ = 2625.4996


def start_geometry():
    """The enolate CH2=CH-O(-) in the xy plane, and acetaldehyde 3.0 Angstrom above its CH2 carbon."""
    enolate = [
        ('C', (0.000, 0.000, 0.000)),     # 0: the enolate's CH2 carbon, the nucleophile
        ('C', (1.350, 0.000, 0.000)),     # 1: its CH carbon
        ('O', (1.990, 1.108, 0.000)),     # 2: its oxygen
        ('H', (-0.545, 0.944, 0.000)),
        ('H', (-0.545, -0.944, 0.000)),
        ('H', (1.895, -0.944, 0.000)),
    ]
    # acetaldehyde, its heavy atoms in a plane parallel to the enolate's, its C=O carbon over the CH2 carbon
    aldehyde = [
        ('C', (0.000, 0.000, 3.000)),     # 6: the C=O carbon, the electrophile
        ('O', (-0.600, 1.040, 3.000)),    # 7: its oxygen
        ('H', (-0.550, -0.950, 3.000)),   # 8: the aldehyde H
        ('C', (1.500, 0.050, 3.000)),     # 9: the methyl carbon
        ('H', (1.900, -0.950, 3.000)),
        ('H', (1.850, 0.580, 3.890)),
        ('H', (1.850, 0.580, 2.110)),
    ]
    sym = [a[0] for a in enolate + aldehyde]
    pos = [a[1] for a in enolate + aldehyde]
    return Atoms(sym, positions=pos)


def calculator():
    try:
        return TBLite(method='GFN2-xTB', charge=-1, solvation=('alpb', 'water'), verbosity=0), 'GFN2-xTB with ALPB water'
    except Exception:  # an older tblite without solvation
        return TBLite(method='GFN2-xTB', charge=-1, verbosity=0), 'GFN2-xTB, gas phase'


def kabsch(P, Q):
    """Rotate and translate P onto Q (least squares); return the moved P."""
    pc, qc = P.mean(0), Q.mean(0)
    H = (P - pc).T @ (Q - qc)
    U, S, Vt = np.linalg.svd(H)
    d = np.sign(np.linalg.det(Vt.T @ U.T))
    R = Vt.T @ np.diag([1, 1, d]) @ U.T
    return (R @ (P - pc).T).T + qc


def bonds(atoms, scale=1.2):
    cov = {'H': 0.31, 'C': 0.76, 'O': 0.66}
    s, p = atoms.get_chemical_symbols(), atoms.get_positions()
    out = []
    for i in range(len(s)):
        for j in range(i + 1, len(s)):
            if np.linalg.norm(p[i] - p[j]) < scale * (cov[s[i]] + cov[s[j]]):
                out.append((i, j))
    return out


def run():
    atoms = start_geometry()
    calc, method = calculator()
    atoms.calc = calc
    NU, EL = 0, 6
    frames, energies, dists = [], [], []
    for d in np.round(np.arange(3.00, 1.549, -0.05), 3):
        atoms.set_constraint()
        atoms.set_distance(NU, EL, d, fix=0.5)
        atoms.set_constraint(FixBondLength(NU, EL))
        BFGS(atoms, logfile=None).run(fmax=0.03, steps=400)
        frames.append(atoms.get_positions().copy()); energies.append(atoms.get_potential_energy()); dists.append(float(d))
    atoms.set_constraint()
    BFGS(atoms, logfile=None).run(fmax=0.02, steps=600)
    d_end = float(np.linalg.norm(atoms.get_positions()[NU] - atoms.get_positions()[EL]))
    # scan points squeezed shorter than the relaxed product's bond are dropped, so the bond only ever shortens
    keep = [k for k, d in enumerate(dists) if d > d_end + 1e-6]
    frames, energies, dists = [frames[k] for k in keep], [energies[k] for k in keep], [dists[k] for k in keep]
    frames.append(atoms.get_positions().copy()); energies.append(atoms.get_potential_energy()); dists.append(d_end)
    # align every frame to the one before it, so the picture neither drifts nor spins
    for k in range(1, len(frames)):
        frames[k] = kabsch(frames[k], frames[k - 1])
    e0 = energies[0]
    rel = [(e - e0) / 27.211386 * HARTREE_KJ for e in energies]  # ASE energies are in eV
    return atoms, method, frames, rel, dists


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--write', action='store_true')
    a = ap.parse_args()
    atoms, method, frames, rel, dists = run()
    sym = atoms.get_chemical_symbols()
    product_bonds = bonds(atoms)
    print(method)
    for d, e in zip(dists, rel):
        print(f'  C-C {d:5.2f} A   E {e:8.1f} kJ/mol')
    print('product bonds:', product_bonds)
    assert (0, 6) in product_bonds, 'the new C-C bond did not form'
    if a.write:
        data = {
            '_about': 'Written by tools/aldol_path.py. Do not edit by hand. The aldol step on the back of evidence card 4: '
                      'the enolate of acetaldehyde adding to acetaldehyde (OpenStax Organic Chemistry, Section 23.1). '
                      'Positions in Angstrom; energies relative to the first frame, in kJ/mol, for the record only (the '
                      'game does not show them). A computed teaching picture of one reaction coordinate, not a '
                      'transition-state search or a measurement.',
            'method': method + ' (tblite), relaxed scan of the new C-C distance, then a free optimization of the product',
            'charge': -1,
            'atoms': sym,
            'roles': {'nucleophile_C': 0, 'enolate_O': 2, 'electrophile_C': 6, 'carbonyl_O': 7, 'new_stereocentre': 6},
            'cc_distance_A': [round(d, 3) for d in dists],
            'energy_kJ_per_mol': [round(e, 1) for e in rel],
            'product_bonds': [list(b) for b in product_bonds],
            'frames': [[[round(float(v), 3) for v in p] for p in f] for f in frames],
        }
        with open(OUT, 'w') as f:
            json.dump(data, f, separators=(',', ':'))
            f.write('\n')
        print('wrote', os.path.relpath(OUT))


if __name__ == '__main__':
    main()
