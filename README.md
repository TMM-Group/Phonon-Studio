# Phonon Studio

[![GaAs atomic motion and phonon dispersion in Phonon Studio](docs/architecture.svg)](https://tmm-group.github.io/Phonon-Studio/?example=gaas-gamma)

*[GaAs, mp-2534](https://phonix-db.org/ver2026.03.28.1/data_0002001-0003000/mp-2534.html) · [The highlighted K→Γ optical mode (8.08 THz)](https://tmm-group.github.io/Phonon-Studio/?example=gaas-gamma) moves Ga and As in opposite directions along [110]. Redrawn from [Phonix, M. Ohnishi et al.](https://doi.org/10.1038/s41524-026-02033-w) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).*

[Open the visualizer](https://tmm-group.github.io/Phonon-Studio/) · [Releases](https://github.com/TMM-Group/Phonon-Studio/releases) · [Import a calculation](#input-formats) · [Predict phonons](#predict-from-a-structure) · [License](#license) · [Sources & Credits](https://tmm-group.github.io/Phonon-Studio/#sources) · [Data and citations](DATA.md)

Inspired by Henrique Miranda’s [Phononwebsite](https://github.com/henriquemiranda/phononwebsite), Phonon Studio was developed with the assistance of AI tools to connect phonon dispersion curves with atomic motion. Select a branch and a q point to see how atoms vibrate when eigenvectors are available. You can also search public calculations, explore large supercells and prepare figures for publication.

## What Phonon Studio adds

| Task | How Studio helps |
| --- | --- |
| Find a calculation | Search Phonix, PhononDB, Materials Project DFPT and Harmonic v1.1, and PhononBench-MP40 by formula, MP ID or space group. Filter DFT vs MLP. Filter for dispersions, full vibrational modes or density of states (DOS). |
| Explore large supercells | WebGL draws repeated atoms and bonds on the GPU. Studio loads one archived dispersion at a time and caches recent selections so you can switch back quickly. |
| Check the crystal structure | Inspect the space group and lattice parameters beside the crystal. Compare the input and conventional cells, and check the detected symmetry against the database assignment. |
| Study the effect of strain | Explore 16 crystals at seven strains using force constants computed with CHGNet, MACE-MP-0b3 or NEP89. A [local workflow](#predict-from-a-structure) handles your own structures. |
| Assign Γ modes | Obtain IR, Raman and hyper-Raman selection rules, then identify individual branches with Γ eigenvectors. |
| Follow an instability | Export a [frozen-mode scan](#scan-a-frozen-phonon) to POSCAR and CIF. Evaluate energies in the browser with NEP89 or load DFT results. |
| Show coordination | Choose which element pairs to connect, adjust bond distances, draw periodic polyhedra, customize fractional display boundaries and choose element color schemes. Export [editable arrow overlays and looping GIFs](#crystal-figures-and-movies). |
| Prepare a figure | Export vector SVG or PDF at 90 or 180 mm, choose a high-resolution PNG or save the underlying branch frequencies as CSV. Figure styles are independent of the interface theme. |

Studio reuses Phononwebsite’s dynamical matrix code under the [BSD 3-Clause license](public/phononwebsite-LICENSE.txt). See the [software credits](DATA.md#figures-models-and-software) for the upstream revision and dependencies.

## Try it with two crystals

1. **GaAs** opens with eigenvectors. Choose a branch and a q point, rotate the crystal and adjust the vibration amplitude.
2. **BaWO₄** is bundled as a dispersion example. Open **Data library**, search for `mp-1300570` and select the Phonix record. Explore 36 branches across 418 q points, then choose **View DOS**. This archive contains frequencies and a static structure. Animation requires eigenvectors.

You can also drop a [supported calculation](#input-formats) into the viewer. Your local files stay in your browser.

## Use the viewer

- Click or drag on the dispersion. Left and right step through q points, up and down change modes, and Space toggles playback. Click the mode number for exact indices. Drag the structure to orbit, scroll to zoom, double-click to reset.
- **Expand** opens a centered view of the structure or dispersion. The available height limits the plot width. Press Escape or click the backdrop to return to the same mode and camera.
- **Path labels** show their reciprocal fractional coordinates on hover, tap or keyboard focus. A vertical bar separates disconnected endpoints. Nearby labels use staggered rows at their actual path distances, including in figure exports. For example, open [mp-945184 in MP Harmonic v1.1](https://tmm-group.github.io/Phonon-Studio/?source=MPH&id=mp-945184) to inspect the short H–C and E–M₁ segments of YCuTe₂.
- **Appearance** switches between Dark, Light, Dusk, Paper and the system preference. Your choice stays on this device. Figure colors are selected separately.
- **Data library** combines the original 39,577 searchable records with the progressively mirrored Materials Project Harmonic v1.1 and PhononBench-MP40 releases. The default **With spectra** view shows dispersions and DOS. Choose **Bands only** to limit results to dispersions, **All records** for the full index, or **Metadata only** to inspect entries without spectra. Each source keeps its own results for a shared MP ID. Search by formula, MP ID, group symbol such as `F-43m`, or group number such as `#216`. Select the row to stay in Studio. The external link opens the source in a separate tab. Materials Project and PhononDB files are requested from their hosts on demand, subject to availability and CORS.
- **Phonix** lists 28,094 catalog entries. Verified dispersions appear first. Choose **Bands only** to hide summaries, **Archive bands** for the historical calculations or **Full modes** for bundled interactive examples. The default GaAs example uses the revised release. The archive filter selects its older calculation. **View DOS** appears on archive dispersions when the DOS entry matches the archive ID and has no conflicting space group. **DOS only** displays a summary directly in Studio and, where available, links to independent calculations for the same MP ID. **Check revised modes** requests an optional file from Phonix. The DOS plot stays visible if the request fails. Check the phase, path and calculation settings when comparing them.
- **Archive coverage** grows as the [data workflow](https://github.com/TMM-Group/Phonon-Studio/actions/workflows/archive.yml) processes the [Hugging Face release](https://huggingface.co/datasets/phonix-db/phonix-full). The Phonix list displays the current count. The site bundles 626 dispersions from batches 1–3 and 1301. Further data are indexed from the public `phonix-data` branch. Only one small record is loaded per selection. See [data notices](DATA.md) before using historical calculations for research.
- **Filters** include fixed volume, volume relaxed, multiple sources and imaginary modes. The imaginary-mode filter checks for a frequency below −0.1 cm⁻¹ on an available path. MP40 Stable/Unstable filters preserve the original workflow labels, not a DFT or whole-Brillouin-zone verdict. It is a search aid. An unobserved instability can exist elsewhere in the Brillouin zone. Exact element symbols such as `Co` search by species.
- **Calculation method** distinguishes DFT (Phonix, PhononDB, Materials Project DFPT and Harmonic v1.1) from MLP (PhononBench-MP40, MatterSim-v1.0.0-5M). Imported calculations are unspecified unless their origin is known. The two expanded datasets have 26,413 and 46,899 upstream records respectively; only verified indexed records contribute to search counts. Choose **MLP** and **Bands only** to see reconstructed MP40 spectra. For example, open [mp-1094108 (Na₂Zn₂S₃)](https://tmm-group.github.io/Phonon-Studio/?source=MP40&id=mp-1094108) to inspect its 42 branches. Copy the browser address to share a specific MP40 or MP Harmonic calculation. Metadata-only rows link to the original archive and identify separately available calculations by method. Both new sources provide frequencies and static structures without eigenvectors.
- **Structure settings → Cell & supercell** shows the cell type when symmetry analysis can identify it. Use **Display cell** to switch to conventional axes when the transformation has been verified against the original sites. For GaAs, the primitive cell has a = b = c = 3.9993 Å and α = β = γ = 60°. The conventional cell has a = b = c = 5.6559 Å and α = β = γ = 90°. Click the header to compare both cells. Structures with eigenvectors start in the original cell. Static structures start in the conventional cell when available and include periodic atoms on upper faces for inputs up to 2,048 sites.
- **Lattice views** use the **a**, **b** and **c** buttons in the upper left of the crystal viewer. The lower-left marker shows the projected lattice axes. Each looks along the corresponding direct lattice vector of the displayed cell, including in oblique cells. Drag to rotate freely or double-click to reset. For Cartesian x, y and z, use **Structure settings → Cartesian view**.
- **Structure settings → Line styles** controls the cell outline and bonds separately. Choose solid, dashed or dotted cell lines, a color and a width of 0.5–5 px at a 450 px short side. The width scales with export resolution. Enable **Internal cell edges** to outline each cell. Under **Bond lines**, choose **Unicolor cylinder** for a single color or **Bicolor cylinder** to split the bond at its midpoint, with each half matching its atom. **Color bonds by atom** also works for line, dashed and dotted bonds. Bond diameters range from 0.03 to 0.50 Å. **Reset styles** keeps the visibility switches and distance rules.
- **Display boundary** accepts a fractional interval for each axis of the displayed cell. Select **Include upper faces (periodic atoms)** and **Apply range** to complete faces, edges and corners independently of the lines. Switching cell basis clears custom limits. At finite q, each displayed image retains the phase of its original lattice translation. The dispersion, mode analysis and frozen-phonon exports use the input basis. Polyhedra may extend outside the box to complete their coordination shells.
- **Element color scheme** offers Studio (default), VESTA, Jmol, Alloy, CPK, MOLCAS GV and Okabe–Ito, separately from ball-and-stick, space-filling and point rendering. Crystal images and mode GIFs share the viewer’s palette and line styles.
- **Structure details** opens from the line directly below the crystal title. Symmetry uses the undistorted sites in the source structure and is independent of playback, rotation and supercell display. Moyo runs in a separate WebAssembly worker with a starting tolerance of 0.001 Å. For inputs over 2,048 sites, a timeout or failed identification, the viewer shows the original cell parameters. The library's groups are source metadata or precomputed estimates. See [provenance and exceptions](DATA.md).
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

- Open **Crystal structure → Bond pairs** or **Structure settings → Bond pairs**. In BaTiO₃, choose **Only** on the Ti–O row to isolate Ti–O connections. Toggle other pairs individually or enable or disable all pairs together. Set **Min** and **Max** in Å to include both endpoints. Nearest-distance hints cover separations up to 5 Å. Use ↑ and ↓ inside a distance field to adjust it by 0.01 Å. Clear the field for automatic values. You can reset one row or restore all defaults. Switching materials clears the overrides.
- In the standard view, bonds connect sites within the displayed supercell. The default cutoff scales the sum of the covalent radii. In the polyhedral view, pair rules filter the sticks from each center to its periodic neighbors. The automatic upper limit follows the coordination shell. **Neighbor shell** controls the faces independently. Bond settings affect the drawing and image exports only. They leave POSCAR and CIF coordinates unchanged. For the 4.000 Å cubic BaTiO₃ example in a 2 × 2 × 2 display, Ti–O alone gives 36 sticks at 2.000 Å. With Ti polyhedra, periodic vertices complete the eight octahedra and give 48 sticks. These counts describe the view, not a bond order or an independent measurement of chemical bonding.
- Try [Sn (mp-55, PhononBench-MP40)](https://tmm-group.github.io/Phonon-Studio/?source=MP40&id=mp-55). Its nearest Sn–Sn distance of 3.347 Å exceeds the default cutoff. Choose **Show nearest Sn–Sn** to draw the first shell. The 3 × 3 × 2 conventional view has 66 displayed positions including periodic copies and 144 first-neighbor connections. This optional distance rule is a visual aid and leaves the source geometry intact.
- The viewer skips ordinary bonds above 24,000 displayed atoms. If a distance range produces too many contacts to render safely, Studio shows a warning and hides the full set of bonds. Narrow the range or use fewer repeats.
- Toggle **Polyhedra** beside the crystal title. In **Structure settings**, choose the central element, neighbor shell and opacity. The initial shell extends to 1.18 times the nearest distance. Periodic images complete boundary shells. Center-to-vertex sticks replace ordinary bonds while the shell is visible. Closed polyhedra require 4–16 neighbors, with limits of 4,000 displayed atoms and 2,000 polyhedra. Check the shell before interpreting a coordination environment.
- Opening **Export** pauses the viewer and captures the current orientation and phase. Crystal exports use the displayed cell, bonds, polyhedra and **Vectors** setting. The colored **a**, **b**, **c** marker appears in the lower left by default. Turn **Lattice axes** off to hide it. The view buttons stay on the website.
- Choose **Crystal image** for a still. With **Vectors** off, the image shows equilibrium positions. With **Vectors** on, arrows start at the displaced atom centers and the crystal hides the parts behind its surfaces. Adjust **Displacement arrows**, color, scale and phase in the export preview without changing the viewer. **Current frame** restores the captured phase. **Auto phase** maximizes the sum of squared projected displacements.
- PNG and SVG fit the full crystal to the frame at up to 4,252 pixels wide (90 mm at 1,200 dpi or 180 mm at 600 dpi). SVG keeps the axes and individual arrows editable over a high-resolution crystal image. The arrow group uses a visibility mask. Release the mask in a vector editor before moving an arrow outside its visible outline.
- **Mode GIF** renders one repeating cycle with 16–40 frames at up to 1,920 × 1,440 pixels. In browsers with WebM recording, **Mode video** records five seconds at 1,280 × 960 pixels. Both formats animate the atoms even with arrows off. Motion is illustrative and requires eigenvectors. For print, use PNG or SVG to preserve the full color range.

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

## Version history and backups

The [expanded-data workflow](.github/workflows/expanded-data.yml) transfers the pinned original archives in independent shards. Separate data branches store the validated frequency and structure files and their indexes. The release bundles a small selection of spectra for same-origin access. The raw archives remain upstream. It can take hours to process all records and may be resumed by dispatching the full scope. See DATA.md for details.

After a successful deployment from `main`, the [publishing workflow](.github/workflows/pages.yml) creates a [GitHub Release](https://github.com/TMM-Group/Phonon-Studio/releases) for each new combination of source code and data snapshots. Tags use the Beijing calendar date, for example `20261226`, then `20261226.1`, `20261226.2` and so on for later changes on the same day. Redeploying an identical pair skips release creation. Existing tags are never moved by the workflow.

To recover a version, download its source archive or check out the tag and run `npm ci` followed by `npm run build`. The release notes link the exact data revision used by Pages. To reproduce that mirror, check out the linked revision of `phonix-data` in a separate `archive-data` directory, then run `python3 scripts/mirror_phonix.py archive-data dist`. Remote services, optional model weights and locally uploaded files are outside the backup.

## License

TMM Group and Phonon Studio contributors license the original Phonon Studio code under the [BSD 3-Clause License](LICENSE). You may use, modify and redistribute the code, including commercially. Retain the copyright notice, conditions and disclaimer when redistributing it. Obtain prior written permission before using the names of the copyright holder or contributors to endorse or promote a derived product.

Third-party code, fonts, datasets and model weights remain subject to their own terms. Keep the [Phononwebsite notice](public/phononwebsite-LICENSE.txt) with its numerical routines. See [DATA.md](DATA.md) for source-specific rights and citations and the [package notices](https://tmm-group.github.io/Phonon-Studio/licenses.txt) for dependencies.

## Acknowledgments

Search [Sources & Credits](https://tmm-group.github.io/Phonon-Studio/#sources) by author, dataset, library or DOI. Each entry explains where Studio uses the resource and links to the original work. For a specific calculation, open **Docs** in the viewer to check its source and method.

We thank Henrique Miranda and the [Phononwebsite](https://henriquemiranda.github.io/phononwebsite/phonon.html) contributors for the original interactive phonon viewer, the numerical routines and the converted data that helped make Phonon Studio possible. We also thank the researchers and maintainers of the databases, models and software below.

When publishing a figure or calculation, cite the original record, the method and the particular model version you used. Describe any transformations applied to the data. [DATA.md](DATA.md) records version differences, attribution requirements and known limitations. Software licenses and data rights are separate.

### Phonon data

The [catalog](scripts/catalog.py) brings together 28,094 Phonix, 9,970 PhononDB and 1,513 Materials Project entries. Those are searchable records. Availability of frequencies, structures and eigenvectors varies by source. Studio also provides its own calculated examples, described [below](#interatomic-potentials-and-reference-calculations).

| Source | How Studio uses it | Credit and terms |
| --- | --- | --- |
| [Phonix](https://phonix-db.org/) | The [revised release](https://phonix-db.org/ver2026.03.28.1/index.html) supplies the catalog and GaAs modes. The earlier v2026.03.28 [summary](https://huggingface.co/datasets/phonix-db/phonix-summary) and [full archive](https://huggingface.co/datasets/phonix-db/phonix-full) supply DOS, structures and [ALAMODE](https://alamode.readthedocs.io/) dispersion tables. The archive predates the Born effective charge correction. | [M. Ohnishi et al. (2026)](https://doi.org/10.1038/s41524-026-02033-w) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [Access terms](https://phonix-db.org/terms.html) |
| [PhononDB](https://github.com/atztogo/phonondb) | The [NIMS directory](https://github.com/atztogo/phonondb/blob/main/mdr/phonondb/README.md) links individual calculations. Studio uses [Phononwebsite’s converted files](https://github.com/henriquemiranda/phononwebsite/tree/cc5d0c7801bcef5b1b43c67fbaa7c4e2d1806b5f/data/phonondb2017) and bundles a Si example. | [A. Togo, NIMS MDR](https://doi.org/10.48505/nims.4197) · [Si record](https://mdr.nims.go.jp/datasets/634c64a4-2849-47ae-9011-f53d1cf6bcac?locale=en) under CC BY 4.0. Check each record’s rights and credit the converter. |
| [Materials Project](https://materialsproject.org/) | Studio indexes the [Phononwebsite catalog](https://github.com/henriquemiranda/phononwebsite/blob/cc5d0c7801bcef5b1b43c67fbaa7c4e2d1806b5f/data/mpdb/models.json) and requests selected DFPT spectra from [AWS Open Data](https://docs.materialsproject.org/downloading-data/aws-opendata) on demand. | [A. Jain et al. (2013)](https://doi.org/10.1063/1.4812323) · [G. Petretto et al. (2018)](https://doi.org/10.1038/sdata.2018.65) · [MP terms](https://materialsproject.org/about/terms) and applicable contributor terms |
| [Materials Project Phonon v1.1](https://doi.org/10.5281/zenodo.20196565) | DFT harmonic phonons (pheasy), 26,413 upstream compounds. Published path band YAML and structures are imported in verified batches. | [Zenodo v1.1 record](https://zenodo.org/records/20196565) · H. Sahasrabuddhe et al. (2026) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [PhononBench-MP40](https://doi.org/10.57760/sciencedb.38735) | 46,899 completed MLP calculations (MatterSim-v1.0.0-5M). Full completed-record metadata; progressively reconstructed Phonopy dispersions from original force constants. Relaxation failures excluded. | [Li, Gao and Lu, Chinese Physics B (2026)](https://doi.org/10.1088/1674-1056/ae843f) · [Workflow](https://github.com/DreamLufei/phononbench_mp40) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

### Further phonon data sources

See [the database survey](docs/phonon-data-sources.md) for candidate sources, data provenance and access limitations. The survey distinguishes newly integrated sources from candidates not yet in the catalog.

### Code and assets in the viewer

| Component | Contribution and license |
| --- | --- |
| [Phononwebsite source](https://github.com/henriquemiranda/phononwebsite/tree/cc5d0c7801bcef5b1b43c67fbaa7c4e2d1806b5f) | Four files in [src/vendor](src/vendor) implement dynamical matrices, non-analytic corrections and diagonalization under [BSD-3-Clause](public/phononwebsite-LICENSE.txt). The [WebAssembly solver](https://github.com/henriquemiranda/phononwebsite/blob/cc5d0c7801bcef5b1b43c67fbaa7c4e2d1806b5f/wasm/eigen_solver.cpp) uses [Eigen](https://libeigen.gitlab.io/) under [MPL 2.0](https://www.mozilla.org/MPL/2.0/). |
| [Moyo](https://github.com/spglib/moyo) ([`@spglib/moyo-wasm`](https://www.npmjs.com/package/@spglib/moyo-wasm)) · [K. Shinohara (2026)](https://doi.org/10.6084/m9.figshare.31081162.v1) | The WebAssembly package identifies crystal symmetry and supplies the operations and Wyckoff positions used for Γ analysis. Available under MIT or Apache-2.0. Studio includes the [MIT notice](public/moyo-license.txt). |
| [React and React DOM](https://github.com/facebook/react) · [Lucide React](https://github.com/lucide-icons/lucide) | Interface components under MIT and icons under ISC, with MIT notices for icons derived from [Feather](https://github.com/feathericons/feather). |
| [js-yaml](https://github.com/nodeca/js-yaml) · [fflate](https://github.com/101arrowz/fflate) | YAML parsing, decompression and ZIP export, both under MIT. |
| [jsPDF](https://github.com/parallax/jsPDF) · [svg2pdf.js](https://github.com/yWorks/svg2pdf.js) · [gifenc](https://github.com/mattdesl/gifenc) | Vector PDF export and animated GIF encoding, all under MIT. |
| [Inter](https://github.com/rsms/inter) via [Fontsource](https://fontsource.org/fonts/inter) · [DejaVu Sans](https://dejavu-fonts.github.io/) | Interface text under [SIL OFL 1.1](public/inter-license.txt) and a subset of DejaVu Sans for plot labels under the [DejaVu and Bitstream Vera terms](public/font-license.txt). |

<details>
<summary>Package names and indirect dependencies</summary>

The ten direct browser dependencies in [package.json](package.json) are `react`, `react-dom`, `lucide-react`, `@fontsource-variable/inter`, `@spglib/moyo-wasm`, `js-yaml`, `fflate`, `jspdf`, `svg2pdf.js` and `gifenc`. We also thank the contributors to the indirect packages recorded in the [lockfile](package-lock.json). This list includes optional PDF features and type declarations. A session loads only the code it needs.

- Rendering and graphics — [canvg](https://github.com/canvg/canvg), [html2canvas](https://github.com/niklasvh/html2canvas), [rgbcolor](https://github.com/yetzt/node-rgbcolor), [stackblur-canvas](https://github.com/flozz/StackBlur), [svg-pathdata](https://github.com/nfroidure/svg-pathdata), [svgpath](https://github.com/fontello/svgpath) and [fast-png](https://github.com/image-js/fast-png).
- Document processing and text — [DOMPurify](https://github.com/cure53/DOMPurify) (`dompurify`), [cssesc](https://github.com/mathiasbynens/cssesc), [specificity](https://github.com/keeganstreet/specificity), [css-line-break](https://github.com/niklasvh/css-line-break), [text-segmentation](https://github.com/niklasvh/text-segmentation) and [utrie](https://github.com/niklasvh/utrie).
- Data and compatibility — [base64-arraybuffer](https://github.com/niklasvh/base64-arraybuffer), [iobuffer](https://github.com/image-js/iobuffer), [pako](https://github.com/nodeca/pako), [argparse](https://github.com/nodeca/argparse), [core-js](https://github.com/zloirock/core-js), [@babel/runtime](https://github.com/babel/babel), [regenerator-runtime](https://github.com/facebook/regenerator), [raf](https://github.com/chrisdickinson/raf), [performance-now](https://github.com/braveg1rl/performance-now), [scheduler](https://github.com/facebook/react/tree/main/packages/scheduler) and [DefinitelyTyped](https://github.com/DefinitelyTyped/DefinitelyTyped) (`@types/pako`, `@types/raf`, `@types/trusted-types`).

</details>

### Interatomic potentials and reference calculations

The [example generator](scripts/examples.py) uses the three potentials below to calculate force constants offline. The 336 examples span 16 crystals, seven strain settings and three models. The BaTiO₃ reference energy scans also use these models. Studio distributes the derived results. Model weights stay with their providers.

| Potential | Source and reference | Where it runs |
| --- | --- | --- |
| [CHGNet](https://chgnet.lbl.gov/) v0.3.0 | [B. Deng et al. (2023)](https://doi.org/10.1038/s42256-023-00716-3) · [Code and modified BSD terms](https://github.com/CederGroupHub/chgnet/blob/main/LICENSE) | Offline examples and local calculations through the CHGNet ASE calculator. |
| [MACE-MP-0b3 medium](https://github.com/ACEsuit/mace-foundations/releases/tag/mace_mp_0b3) | [I. Batatia et al. (2025)](https://doi.org/10.1063/5.0297006) · [MACE](https://github.com/ACEsuit/mace) and the [0b3 model](https://github.com/ACEsuit/mace-foundations) under MIT | Offline examples and local calculations with the double-precision MACE calculator. |
| [NEP89, 20250409](https://github.com/brucefan1983/GPUMD/tree/v4.9/potentials/nep/nep89_20250409) | [T. Liang et al. (2026)](https://doi.org/10.1038/s43588-026-01009-6) · [Z. Fan et al. (2022)](https://doi.org/10.1063/5.0106617) · [GPUMD v4.9](https://github.com/brucefan1983/GPUMD/tree/v4.9) software under GPLv3. Check the provider’s terms for weights. | Calorine evaluates the offline examples. Studio’s [independent energy evaluator](src/nep89.js) reads the original weights on request for browser scans. |

### Scientific tools and optional local workflows

- [ASE](https://ase-lib.org/) (LGPL-2.1-or-later, [Larsen et al.](https://doi.org/10.1088/1361-648X/aa680e)) handles structures and calculators. [Phonopy](https://phonopy.github.io/phonopy/) (BSD-3-Clause, [Togo](https://doi.org/10.7566/JPSJ.92.012001) and [Togo et al.](https://doi.org/10.1088/1361-648X/acd831)) generates displacements and reconstructs force constants. [NumPy](https://numpy.org/) and [PyTorch](https://pytorch.org/) provide numerical and model support under BSD-3-Clause.
- [Calorine](https://calorine.materialsmodeling.org/) (MPL 2.0, [Lindgren et al.](https://doi.org/10.21105/joss.06264)) supplies the CPU NEP calculator. Local predictions use [SeeK-path](https://github.com/materialscloud-org/seekpath) (MIT, [Hinuma et al.](https://doi.org/10.1016/j.commatsci.2016.10.015)) for automatic band paths. The optional [DPA4C adapter](https://docs.deepmodeling.com/projects/deepmd/en/latest/model/dpa4c.html) requires [DeePMD-kit](https://github.com/deepmodeling/deepmd-kit) (LGPLv3) and a user-supplied checkpoint.
- [spglib](https://github.com/spglib/spglib) ([BSD-3-Clause](public/spglib-license.txt), [Togo et al.](https://doi.org/10.1080/27660400.2024.2384822)) provided the offline symmetry index and international symbols. [Apache Arrow / PyArrow](https://arrow.apache.org/docs/python/) (Apache-2.0) reads the Phonix Parquet summary.

### Design and scientific references

- Element colors are adapted from our [PerovPilot crystal palette](https://github.com/TMM-Group/PerovPilot/blob/3edd77d44de9e0090a628534e76101bb3afda0a2/src/crystalPalette.js) under MIT, including the Jmol and VESTA tables from [pymatgen](https://github.com/materialsproject/pymatgen), Alloy colors from [MatterViz](https://github.com/janosh/matterviz), [mendeleev](https://github.com/lmmentel/mendeleev), [Jmol's color guide](https://jmol.sourceforge.net/jscolors/) and the [Okabe–Ito palette](https://jfly.uni-koeln.de/color/). See the [complete notices](public/crystal-palette-license.txt). These are color schemes used by Studio's own renderer. [VESTA](https://jp-minerals.org/vesta/en/) inspired the lattice-axis shortcuts and bicolor cylinder option. The fractional display boundaries draw on VESTA and PerovPilot. Studio uses its own renderer.

- [Phononwebsite](https://github.com/henriquemiranda/phononwebsite) inspired the side-by-side dispersion and crystal views. Selecting a q point and branch links the curve to the corresponding motion. The code table above identifies the numerical routines used directly.
- [MatterViz](https://github.com/janosh/matterviz) by Janosh Riebesell and contributors ([MIT](https://github.com/janosh/matterviz/blob/main/license)) inspired the [coordination polyhedra](https://github.com/janosh/matterviz/blob/ef4b7fcc35bc3b563e755931de0ce681b9330724/src/lib/structure/polyhedra.ts) and [element-pair distance controls](https://github.com/janosh/matterviz/blob/ef4b7fcc35bc3b563e755931de0ce681b9330724/src/lib/structure/bonding.ts). Studio implements its own periodic neighbor search, polyhedra and rendering. The [bond table](src/bonds.js) uses 53 covalent radii matching [Cordero et al. (2008)](https://doi.org/10.1039/B801115J) and a 1.35 Å display estimate for unlisted elements. Distances are a visual guide to coordination.
- The [Bilbao Crystallographic Server’s SAM tool](https://cryst.ehu.eus/rep/sam.html) ([Kroumova et al.](https://doi.org/10.1080/0141159031000076110)) supplied the corundum reference for checking Γ selection rules. The server’s [Structure Data Converter & Editor](https://www.cryst.ehu.eus/cgi-bin/cryst/programs/mcif2vesta/index.php?blank=true) inspired the amplitude interval and intermediate-structure download workflow. Studio computes the representations and generates files locally.
- [spgrep-modulation](https://github.com/phonopy/spgrep-modulation) ([BSD-3-Clause](https://github.com/phonopy/spgrep-modulation/blob/develop/LICENSE)) is a reference for symmetry-resolved distortions. Studio independently constructs a scan along one selected eigenvector. For isotropy subgroups and symmetry-selected order-parameter directions, see the [upstream documentation](https://phonopy.github.io/spgrep-modulation/).

### Development and hosting

- [Node.js](https://github.com/nodejs/node/blob/main/LICENSE) (MIT with separate dependency notices) and the [npm CLI](https://github.com/npm/cli) (Artistic-2.0) run the build. [Vite](https://github.com/vitejs/vite), its [React plugin](https://github.com/vitejs/vite-plugin-react) (`@vitejs/plugin-react`) and [Prettier](https://github.com/prettier/prettier) use MIT. [Playwright](https://github.com/microsoft/playwright) (`@playwright/test`, Apache-2.0) runs browser tests.
- [GitHub Actions](.github/workflows) builds the data and publishes the viewer on [GitHub Pages](https://pages.github.com/). See the [package lock](package-lock.json) for resolved versions and the [published package notices](https://tmm-group.github.io/Phonon-Studio/licenses.txt) for license texts.

## Contact

**Tang Materials Modeling Group**  
Beijing Institute of Technology

[gtang@bit.edu.cn](mailto:gtang@bit.edu.cn) · [TMM Group website](https://tmm-group.github.io/) · [Phonon Studio on GitHub](https://github.com/TMM-Group/Phonon-Studio) · [Ferroelectric Atlas on GitHub](https://github.com/TMM-Group/Ferroelectric-Atlas)
