# Phonon Studio

[Open the visualizer](https://tmm-group.github.io/Phonon-Studio/) · [Import a calculation](#input-formats) · [Predict phonons](#predict-from-a-structure) · [Data, licenses and citations](DATA.md)

Inspired by Henrique Miranda’s [Phononwebsite](https://github.com/henriquemiranda/phononwebsite), TMM Group developed Phonon Studio to connect phonon dispersion curves with atomic motion. Select a branch and a q point to see how atoms vibrate when eigenvectors are available. You can also search public calculations, explore large supercells and prepare figures for publication.

## What Phonon Studio adds

| Task | How Studio helps |
| --- | --- |
| Find a calculation | Search Phonix, PhononDB and Materials Project together by formula, MP ID or space group. Filter for dispersions, full vibrational modes or density of states (DOS). |
| Explore large supercells | WebGL draws repeated atoms and bonds on the GPU. Studio loads one archived dispersion at a time and caches recent selections so you can switch back quickly. |
| Check the crystal structure | Inspect the space group and lattice parameters beside the crystal. Compare the input and conventional cells, and check the detected symmetry against the database assignment. |
| Study the effect of strain | Explore 16 crystals at seven strains using force constants computed with CHGNet, MACE-MP-0b3 or NEP89. A [local workflow](#predict-from-a-structure) handles your own structures. |
| Assign Γ modes | Obtain IR, Raman and hyper-Raman selection rules, then identify individual branches with Γ eigenvectors. |
| Follow an instability | Export a [frozen-mode scan](#scan-a-frozen-phonon) to POSCAR and CIF. Evaluate energies in the browser with NEP89 or load DFT results. |
| Show coordination | Draw periodic polyhedra and export [editable arrow overlays and looping GIFs](#crystal-figures-and-movies). |
| Prepare a figure | Export vector SVG or PDF at 90 or 180 mm, choose a high-resolution PNG or save the underlying branch frequencies as CSV. Figure styles are independent of the interface theme. |

Studio reuses Phononwebsite’s dynamical matrix code under the [BSD 3-Clause license](public/phononwebsite-LICENSE.txt). See the [software credits](DATA.md#figures-models-and-software) for the upstream revision and dependencies.

## Try it with two crystals

1. **GaAs** opens with eigenvectors. Choose a branch and a q point, rotate the crystal and adjust the vibration amplitude.
2. **BaWO₄** is bundled as a dispersion example. Open **Data library**, search for `mp-1300570` and select the Phonix record. Explore 36 branches across 418 q points, then choose **View DOS**. This archive contains frequencies and a static structure. Animation requires eigenvectors.

You can also drop a [supported calculation](#input-formats) into the viewer. Your local files stay in your browser.

## Use the viewer

- Click or drag on the dispersion. Left and right step through q points, up and down change modes, and Space toggles playback. Click the mode number for exact indices. Drag the structure to orbit, scroll to zoom, double-click to reset.
- **Appearance** switches between Dark, Light, Dusk, Paper and the system preference. Your choice stays on this device. Figure colors are selected separately.
- **Data library** lists 39,577 calculations across three sources. Search by formula, MP ID, group symbol such as `F-43m`, or group number such as `#216`. Select the row to stay in Studio. The external link opens the source in a separate tab. Materials Project and PhononDB files are requested from their hosts on demand, subject to availability and CORS.
- **Phonix** lists 28,094 catalog entries. Verified dispersions appear first. Choose **Bands only** to hide summaries, **Archive bands** for the historical calculations or **Full modes** for bundled interactive examples. The default GaAs example uses the revised release. The archive filter selects its older calculation. **View DOS** appears on archive dispersions when the DOS entry matches the archive ID and has no conflicting space group. **DOS only** displays a summary directly in Studio and, where available, links to independent calculations for the same MP ID. **Check revised modes** requests an optional file from Phonix. The DOS plot stays visible if the request fails. Check the phase, path and calculation settings when comparing them.
- **Archive coverage** grows as the [data workflow](https://github.com/TMM-Group/Phonon-Studio/actions/workflows/archive.yml) processes the [Hugging Face release](https://huggingface.co/datasets/phonix-db/phonix-full). The Phonix list displays the current count. The site bundles 626 dispersions from batches 1–3 and 1301. Further data are indexed from the public `phonix-data` branch. Only one small record is loaded per selection. See [data notices](DATA.md) before using historical calculations for research.
- **Filters** include fixed volume, volume relaxed, multiple sources and imaginary modes. The last filter checks for a frequency below −0.1 cm⁻¹ on an archived path. It is a search aid. An unobserved instability can exist elsewhere in the Brillouin zone. Exact element symbols such as `Co` search by species.
- **Structure details** opens from the line directly below the crystal title. Read the conventional lattice there and compare its cell lengths, angles, site count and volume with the input cell in the dialog. Symmetry uses the undistorted sites in the source structure and is independent of playback, rotation and supercell display. Moyo runs in a separate WebAssembly worker with a starting tolerance of 0.001 Å. For inputs over 2,048 sites, a timeout or failed identification, the viewer shows the original cell parameters. The library's groups are source metadata or precomputed estimates. See [provenance and exceptions](DATA.md).
- **Export** provides SVG and vector PDF with 90 or 180 mm widths, PNG at 300 or 600 dpi, and 1200 dpi at 90 mm. Choose Journal, Monochrome, Colorblind safe, Viridis or Studio. Download a crystal image with transparent or solid background, a 5-second WebM where supported, or a CSV of frequencies in THz with a segment column for disconnected paths. Copy the citation before publication. Export uses all branches and omits the interactive marker.

## Identify IR and Raman activity

Open **IR & Raman**. Start with the current crystal, upload an ordered CIF or VASP 5 POSCAR, or enter the space group and one occupied Wyckoff orbit per line. For corundum, select **Al₂O₃ example**, or enter group 167 and the two lines `Al 12c` and `O 18e`. The hexagonal cell has a = 4.7597 Å and c = 12.9935 Å, with Al at (0, 0, 0.3523) and O at (0.3065, 0, ¼).

| Γ activity for corundum | Optical irreps | Degrees of freedom |
| --- | --- | --- |
| IR | 2A₂u + 4Eu | 10 |
| Raman | 2A₁g + 5Eg | 12 |
| Hyper-Raman | 2A₁u + 2A₂u + 4Eu | 12 |

The primitive cell has 10 atoms, 3 translations and 27 optical degrees of freedom. Channels overlap. Expand the site contributions, mechanical representation or tensor components, or save a CSV. The calculation uses the occupied Wyckoff sites, so specifying the space group alone is insufficient. Standard settings of the 230 space groups are supported. Use explicit symmetry operators for a nonstandard CIF and check the detected group and tolerance.

These are symmetry selection rules for ordered, nonmagnetic structures. They give no peak intensities. For a primitive input with up to 256 atoms and eigenvectors, choose **Go to Γ** and select a branch. Studio checks the atom map, removes uniform translation and requires at least 99% projection on one optical irrep for a unique label. A directional LO–TO correction can mix modes. Band-only structures still allow a symmetry decomposition.

## Scan a frozen phonon

1. Choose **ML prediction → CHGNet → BaTiO3** at 0% strain and predict. Open **Frozen phonon → Lowest imaginary** to explore the unstable Γ mode. Another route is to import a calculation with eigenvectors and pick a point on the dispersion.
2. Set **Start**, **End**, **Intervals** and **Phase**. The default −0.10 to +0.10 Å in 20 intervals includes both endpoints and the reference, giving 21 structures. The signed coordinate A sets the largest atomic displacement in Å. It is independent of the playback amplitude.
3. Choose **Download ZIP** for `step_000/POSCAR`, `step_000/structure.cif` and subsequent frames, plus `mode.json`, `displacements.csv` and `scan.csv`. CIF uses P1 with all sites explicit. For a nonzero q, Studio determines commensurate diagonal repeats from the input lattice. The ZIP records the input q and its periodic value. Scans are limited to 20,000 atoms per frame and 200,000 atom positions in total.
4. For DFT, use consistent fixed-cell single points, pseudopotentials, k mesh, spin state and convergence criteria. Keep the mode frozen. Fill `energy_eV` with total energies per supercell and choose **Load energy CSV**. Inspect or export the curve using **Save SVG** or **Save CSV**. If A = 0 is absent the reference is the lowest sampled energy.
5. For a quick estimate, choose **Run NEP89**. This downloads the 15.6 MB GPUMD v4.9 NEP89 (20250409) model on demand and evaluates the current structures on your device. **Use local weights** accepts the same unmodified file. The browser checks its digest and limits the energy scan to 256 atoms per frame. No structure upload is needed. An energy calculation with NEP89 can use a mode from another model or DFT.

For a lattice translation R the direction is the real part of `u exp[i(2π q·R + phase)]`, normalized by the largest site norm over the commensurate supercell. Verify the vector convention of imported files. The scan follows one supplied eigenvector. Degenerate subspaces can have several physically distinct directions. This tool does not enumerate isotropy subgroups, optimize a path or infer a double well from a negative harmonic frequency.

The three BaTiO₃ references use separate CHGNet, MACE-MP-0b3 and NEP89 calculations with a = 4.000 Å, Γ branch 1, phase 0° and 51 samples at 0.01 Å intervals from −0.25 to +0.25 Å. Each model uses its own eigenvector. The chart labels precomputed points, imported data and browser calculations separately. Use DFT to check candidate minima.

For larger scans or other potentials, install the corresponding [local calculator](#predict-from-a-structure) and run the following from the project root. The script and `predict.py` share model options. Load the resulting CSV into the same scan.

```sh
python scripts/frozen_scan.py scan.zip --model chgnet --output energies.csv
```

## Crystal figures and movies

- Toggle **Polyhedra** beside the crystal title. In **Structure settings**, choose the central element, neighbor shell and opacity. The initial shell extends to 1.18 times the nearest distance. Periodic images complete boundary shells. Center-to-vertex sticks replace ordinary bonds while the shell is visible. Closed polyhedra require 4–16 neighbors, with limits of 4,000 displayed atoms and 2,000 polyhedra. Check the shell before interpreting a coordination environment.
- Choose **Export → Crystal image** for an equilibrium structure with optional projected displacement arrows. Choose the arrow color, relative length and phase. **Auto phase** maximizes the sum of squared projected displacements. Rotation and crystal style carry over and the full structure is fitted to the output frame. SVG keeps the arrows as editable paths over a high-resolution PNG crystal layer. The maximum width is 4,252 pixels at 90 mm and 1,200 dpi or at 180 mm and 600 dpi.
- Choose **Export → Mode GIF** for one repeating cycle with 16–40 frames at up to 1,920 × 1,440 pixels. Animation is illustrative. Both motion and arrows require eigenvectors. A GIF uses a limited color palette, so use the PNG or SVG for the printed figure.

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

Open the resulting `band.yaml` in Studio. The script also accepts a CIF path. Choose **ML prediction → My structure** for a command matching the model and input file. The default is CHGNet v0.3.0. For other potentials, install only the corresponding extra software.

| Potential | Extra software or weights | Arguments to append to the command |
| --- | --- | --- |
| MACE-MP-0b3 medium | `python -m pip install mace-torch==0.3.17` and allow the first model download | `--model mace` |
| NEP89 | `python -m pip install calorine==4.1` and download [GPUMD v4.9 weights](https://raw.githubusercontent.com/brucefan1983/GPUMD/v4.9/potentials/nep/nep89_20250409/nep89_20250409.txt) | `--model nep89 --weights nep89_20250409.txt` |
| Custom NEP | Calorine and a compatible model for your elements | `--model nep --weights nep.txt` |
| DPA4C | [Compatible DeePMD-kit](https://docs.deepmodeling.com/projects/deepmd/en/latest/model/dpa4c.html) with the ASE calculator and your own frozen PyTorch export model | `--model dpa4c --weights frozen_model.pt2` |

Use only trusted model files. The MACE adapter also accepts a local model path. The DPA4C adapter passes your checkpoint to DeePMD-kit. A crystal checkpoint was unavailable for end-to-end validation, so this option is local only. No credentials, user coordinates or model weights are uploaded to Pages.

Calculations use paired displacements of 0.015 Å, remove force drift, symmetrize second-order force constants and use Phonopy's automatic path for custom cells. There is no relaxation or non-analytic correction. Test the cell size, displacement, symmetry and force accuracy. Use an independently converged reference before drawing conclusions about soft modes or LO–TO splittings.

### In-browser predictions

Select **ML prediction → Crystal examples**, a potential, a crystal and a linear strain from −3% to +3% at 1% intervals. All 336 combinations use compact force constants calculated directly at that strain, with fractional coordinates fixed in 3 × 3 × 3 supercells. The browser assembles and solves the dynamical matrix at each q point. GitHub Pages hosts static assets. New phonon calculations from bare input structures require a local calculator. Frozen-mode energy scans can run in the browser.

| Phase | Examples |
| --- | --- |
| Cubic perovskite | BaTiO₃, SrTiO₃, PbTiO₃, KTaO₃ |
| Diamond cubic or zinc blende | C, Si, Ge, GaAs, 3C-SiC |
| Wurtzite | GaN, AlN, ZnO |
| Rock salt | NaCl, MgO |
| Face-centered cubic | Al, Cu |

Regenerate the tables with `python scripts/examples.py chgnet`, `python scripts/examples.py mace` or `python scripts/examples.py nep89 --weights nep89_20250409.txt`. Add `--crystals GaAs BaTiO3` for a subset. The scripts record reference frequencies from Phonopy at five samples along each path. Across 15,120 comparisons the largest absolute discrepancy with the browser solver was 0.000117 THz or less. This checks numerical consistency only. It does not establish model accuracy against DFT or experiment. The legacy three-crystal regression in `scripts/train.py` is retained for reproducibility and is no longer used by the interface.

## Numerical and performance notes

The plotted frequency is signed for unstable modes. Colors group branches 1–3 and 4 onward by index. Inspect the eigenvectors to determine their physical character, particularly for unstable crystals and crossings. The plotted paths use straight segments between samples. Phonopy eigenvectors are divided by the square root of the atomic mass and include the basis phase. Explicit Phononwebsite and MP displacements use their supplied complex components. The bundled Phonix GaAs example has basis-phased mass-weighted vectors. Studio divides these by the square root of the atomic mass once. Translated cells contribute the phase 2π q·R. Animation speed and amplitude are visual controls.

Each archived spectrum uses lossless, column-wise delta coding with float64 escapes. A dedicated worker verifies the transfer checksum on secure origins, decodes the selected dispersion and returns the plot before symmetry analysis completes. Hover or keyboard focus can prefetch one archive file. A bounded in-memory cache keeps up to 16 recently viewed archive records with an estimated 12 MiB budget. Selection changes cancel stale requests. The public index refreshes in the background. The default GaAs spectrum travels with the parser worker. Other mode files begin downloading while the worker starts. Up to eight small responses share a 4 MiB cache. Imported files are excluded.

WebGL 2 instancing draws shaded spheres and rods. Changing modes uploads the complex displacements of the basis sites. The GPU applies the translation phase across the supercell. The shader updates displacements with two phase coefficients, avoiding per-frame atom uploads. A spatial hash limits neighbor checks. The bond model uses approximate covalent radii in Å. The cell outline covers the displayed repeat block. A Canvas 2D fallback supports machines without WebGL. Repetitions are limited to 100,000 displayed atoms with bonds disabled above 24,000. Rendering capacity depends on the device.

Workers stream canonical uncompressed band.yaml lines and record eigenvector byte offsets. One selected mode is read on demand. Compressed text and JSON still require full decompression and JSON parsing. MP displacements use float32 storage. Runtime dynamical matrices retain eigenvectors for one q point. Frequencies use float64. Use uncompressed YAML for very large jobs.

## Develop

```sh
npm ci
npm test
npm run dev
npm run build
```

Use Node 22.12+ or 24. To avoid fetching the separate data history when cloning, use `git clone --single-branch --branch main https://github.com/TMM-Group/Phonon-Studio.git`. The build outputs dist with relative URLs for subpath hosting. GitHub Pages uses the Actions workflow in this repository. For a catalog refresh, review the current providers and terms first. No API keys belong in this repository. Run `python scripts/catalog.py` to update the public IDs. For the archived metadata and structures use the [summary](https://huggingface.co/datasets/phonix-db/phonix-summary), the [first batch](https://huggingface.co/datasets/phonix-db/phonix-full/tree/main/subset_tar) and the [NIMS directory](https://raw.githubusercontent.com/atztogo/phonondb/main/mdr/phonondb/README.md). The archive importer checks the source hashes. The symmetry indexer uses curl and caches group numbers outside the repository.

```sh
python -m pip install pyarrow ase spglib==2.8.0
python scripts/phonix_archive.py summary.parquet
python scripts/symmetry.py summary.parquet nims.md ../group-cache
```

### Rebuild the historical dispersions

The manifest in `scripts/phonix-batches.json` pins the Hugging Face revision, byte sizes and LFS SHA-256 hashes. Use Python 3.11+ for the archive tools. Place the original tarballs for batches 1, 2, 3 and 1301 in your current directory. To rebuild the bundled dispersions, run

```sh
python3 - <<'PYTHON'
from pathlib import Path
from scripts.build_phonix_bands import build
import json
batches = json.loads(Path('scripts/phonix-batches.json').read_text())
for name, size, sha in batches['files']:
    i = (int(name[5:12]) - 1) // 1000 + 1
    if i not in {1, 2, 3, 1301}:
        continue
    assert Path(name).stat().st_size == size
    build(Path(name), Path('tmp') / str(i), sha256=sha)
PYTHON
python3 scripts/bundle_phonix.py tmp/1 tmp/2 tmp/3 tmp/1301
npm test
```

Vite expands source ZIPs into single-record files. The manual **Build verified Phonix data** workflow resumes incomplete batches. It can transfer hundreds of GB in total, so it runs only on a manifest change or explicit dispatch. Four independent jobs publish only checked records to `phonix-data`. The Pages workflow mirrors up to 800 MiB of additional records and references the remainder on the data branch. Raw calculation bundles and credentials are never committed.

Confirm the coverage tests before publishing. Archive-only calculations must remain labeled separately from the revised Phonix release.

For optional browser checks, run `npx playwright install chromium` followed by `npm run build` and `npm run e2e`. The tests exercise a 54,000-atom repeat, filtering, Si, the cubic perovskite model and three export formats.
