# Phonon Studio

[Open the visualizer](https://tmm-group.github.io/Phonon-Studio/) · [Data, licenses and citations](DATA.md) · [Phononwebsite](https://github.com/henriquemiranda/phononwebsite)

An English-language phonon workbench for GitHub Pages. Start with the Phonix GaAs calculation, select a branch and q point, then rotate the crystal to inspect the atomic motion. Drop a local calculation into the workspace to explore your own data. Local files stay in your browser.

## Use the viewer

- Click or drag on the dispersion. Left and right step through q points, up and down change modes, and Space toggles playback. Click the mode number for exact indices. Drag the structure to orbit, scroll to zoom, double-click to reset.
- **Data library** searches 39,579 source records with overlapping materials. The Phonix manifest is indexed by MP ID, with partial formula coverage. Follow a Phonix source link and import a single-material archive. The MP and PhononDB loaders request selected files directly from their public hosts. Remote availability and CORS policies can change.
- **Export** provides SVG and vector PDF with 90 or 180 mm widths, PNG at 300 or 600 dpi, and 1200 dpi at 90 mm. Choose Journal, Monochrome, Colorblind safe, Viridis or Studio. Download a crystal image with transparent or solid background, a 5-second WebM where supported, or a CSV of frequencies in THz. Copy the citation before publication. Export uses all branches and omits the interactive marker.

## Input formats

| Origin | What to open |
| --- | --- |
| VASP | Phonopy band.yaml or converted Phononwebsite JSON from vaspout.h5 |
| Quantum ESPRESSO | Phonopy band.yaml, converted JSON for modes, or matdyn .freq.gp for frequencies in inverse centimeters |
| ABINIT | Phonopy band.yaml or Phononwebsite JSON converted from anaddb PHBST.nc |
| CP2K, ABACUS, SIESTA | Force calculations processed by Phonopy into band.yaml |
| Phonix v2026.03.28.1 | Individual .tar.gz containing harmonic/*.json, or the extracted JSON. The archive reader chooses the first harmonic JSON. |
| Other | Materials Project DFPT JSON, Phononwebsite JSON with explicit vectors or supported compact dynamical matrices, CSV with distance then THz frequencies |

The site reads standard Phonopy output with structural information. It cannot derive a phonon dispersion from a bare electronic structure output. For Phonopy, use the [calculator interface](https://phonopy.github.io/phonopy/interfaces.html) for the originating code. Prepare its structure, force sets and supercell first. Example settings for an automatic path in a 3D crystal follow.

```text
BAND = AUTO
EIGENVECTORS = .TRUE.
```

Files without eigenvectors show frequencies without a fabricated animation. Name tables with the .csv or .gp suffix. Gzipped YAML and JSON are accepted. For native VASP, QE and ABINIT conversions, install the [upstream Python package](https://github.com/henriquemiranda/phononwebsite/tree/master/python) and use its documented commands.

```sh
read_vasp_phonon.py vaspout.h5 material
read_qe_phonon.py prefix
read_anaddb_phonon.py anaddb.out_PHBST.nc material
```

## Predict from a structure

On a local machine with Python 3.12, install an appropriate build of PyTorch first. Supply a relaxed, ordered, three-dimensional periodic structure readable by ASE.

```sh
python -m venv .venv
source .venv/bin/activate
python -m pip install torch --index-url https://download.pytorch.org/whl/cpu
python -m pip install -r scripts/requirements.txt
python scripts/predict.py tests/POSCAR --repeat 3 --points 51
```

Open the resulting band.yaml. The script also accepts a CIF path. It uses CHGNet forces for paired displacements of 0.015 Å, removes force drift, symmetrizes second-order force constants and uses Phonopy's automatic path. It performs no relaxation or non-analytic correction. Test cell size, displacement, symmetry and force accuracy. Use an independently converged reference before drawing conclusions about soft modes or LO–TO splittings.

### In-browser strain estimates

A small regression model for each crystal maps isotropic linear strain to compact force constants. The browser reconstructs the dynamical matrix and solves for frequencies and eigenvectors in a worker. The supported interval is −3% to +3%. The model uses ideal fixed fractional positions, 3 × 3 × 3 supercells and no NAC. The optional script above runs the actual neural network for new structures. Pages serves static assets only.

Run `python scripts/train.py` to reproduce the browser models with the CHGNet v0.3.0 checkpoint. Seven integer percentage strains train a cubic least-squares regression. The following absolute frequency errors in THz use six separate half-integer test strains along the sampled paths, with modes ordered by eigenvalue. The reference is direct CHGNet plus Phonopy at the same geometry. These errors do not measure agreement with DFT or experiment.

| Crystal | Reference a (Å) | Mean | Maximum |
| --- | ---: | ---: | ---: |
| Diamond Si | 5.431 | 1.197 | 7.525 |
| Zinc-blende GaAs | 5.653 | 0.355 | 1.940 |
| Cubic BaTiO₃ | 4.000 | 0.260 | 3.518 |

These models are for exploration and software testing. Large errors, especially for Si, make them unsuitable for quantitative publication or stability classification.

## Numerical and performance notes

The plotted frequency is signed for unstable modes. Acoustic and optical colors denote branch indices 1–3 and 4 onward, respectively. Degeneracies, crossings, ordering, and instabilities can invalidate this identification. Inspect the eigenvectors. The plotted paths use straight segments between samples. Phonopy eigenvectors are divided by the square root of the atomic mass and include the basis phase. Explicit Phononwebsite and MP displacements use their supplied complex components. Translated cells contribute the phase 2π q·R. Animation speed and amplitude are visual controls.

WebGL 2 instancing draws shaded spheres and rods. The shader updates displacements with two phase coefficients, avoiding per-frame atom uploads. A spatial hash limits neighbor checks. The bond model uses approximate covalent radii in Å. The cell outline covers the displayed repeat block. A Canvas 2D fallback supports machines without WebGL. Repetitions are limited to 100,000 displayed atoms with bonds disabled above 24,000. Rendering capacity depends on the device.

Workers stream canonical uncompressed band.yaml lines and record eigenvector byte offsets. One selected mode is read on demand. Compressed text and JSON still require full decompression and JSON parsing. MP displacements use float32 storage. Runtime dynamical matrices retain eigenvectors for one q point. Frequencies use float64. Use uncompressed YAML for very large jobs.

## Develop

```sh
npm ci
npm test
npm run dev
npm run build
```

Use Node 22.12+ or 24. The build outputs dist with relative URLs for subpath hosting. GitHub Pages uses the Actions workflow in this repository. For a catalog refresh, review current providers and terms first, then run `python scripts/catalog.py`. No API keys belong in this repository.

For optional browser checks, run `npx playwright install chromium` followed by `npm run build` and `npm run e2e`. The tests exercise a 54,000-atom repeat, filtering, Si, the cubic perovskite model and three export formats.
