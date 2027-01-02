// Keep dataset rights distinct from the terms for software and model weights.
const link = (label, url) => ({ label, url });
const doi = (id, label = "Paper") => link(label, "https://doi.org/" + id);
const gh = (label, path) => link(label, "https://github.com/" + path);
const studio = (label, path) =>
  gh(label, "TMM-Group/Phonon-Studio/blob/main/" + path);
const cc = link("CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/");
const phononwebsite =
  "henriquemiranda/phononwebsite/tree/cc5d0c7801bcef5b1b43c67fbaa7c4e2d1806b5f/";
const matterviz =
  "janosh/matterviz/blob/ef4b7fcc35bc3b563e755931de0ce681b9330724/src/lib/structure/";

export const sections = [
  {
    id: "data",
    title: "Phonon databases",
    intro:
      "Cite the original calculation, release and method. Some records share a Materials Project ID. The counts below describe source coverage, and the library shows which spectra can be opened.",
    entries: [
      {
        name: "Phonix",
        method: "DFT",
        description:
          "The revised v2026.03.28.1 catalog covers 28,094 calculations and supplies the GaAs example. The v2026.03.28 archive provides ALAMODE bands and density of states. Its data predate the Born effective charge correction.",
        citation:
          "M. Ohnishi et al., npj Computational Materials 12, 150 (2026).",
        license: "CC BY 4.0",
        links: [
          link(
            "Revised release",
            "https://phonix-db.org/ver2026.03.28.1/index.html",
          ),
          link(
            "GaAs source",
            "https://phonix-db.org/ver2026.03.28.1/data_0002001-0003000/mp-2534.html",
          ),
          link("Explore GaAs at Γ", "?example=gaas-gamma"),
          doi("10.1038/s41524-026-02033-w"),
          link(
            "Summary",
            "https://huggingface.co/datasets/phonix-db/phonix-summary",
          ),
          link(
            "Full archive",
            "https://huggingface.co/datasets/phonix-db/phonix-full",
          ),
          link("Access terms", "https://phonix-db.org/terms.html"),
          cc,
        ],
      },
      {
        name: "PhononDB",
        method: "DFT",
        description:
          "Studio indexes 9,970 entries and reads files converted by Henrique Miranda and Phononwebsite contributors. The Si example comes from NIMS.",
        citation: "A. Togo, MDR Phonon Calculation Database, NIMS.",
        license:
          "CC BY 4.0 for the Si example. Check each NIMS record for reuse terms.",
        links: [
          doi("10.48505/nims.4197", "NIMS database"),
          gh(
            "Record directory",
            "atztogo/phonondb/blob/main/mdr/phonondb/README.md",
          ),
          gh("Converted files", phononwebsite + "data/phonondb2017"),
          link(
            "Si record",
            "https://mdr.nims.go.jp/datasets/634c64a4-2849-47ae-9011-f53d1cf6bcac?locale=en",
          ),
        ],
      },
      {
        name: "Materials Project · DFPT",
        method: "DFT",
        description:
          "Studio indexes 1,513 density functional perturbation theory calculations from the Phononwebsite catalog. Selected spectra load from AWS Open Data. Check the terms for each batch and contact Materials Project before redistributing data.",
        citation:
          "A. Jain et al., APL Materials 1, 011002 (2013). G. Petretto et al., Scientific Data 5, 180065 (2018).",
        license: "Materials Project and applicable contributor terms",
        links: [
          link("Materials Project", "https://materialsproject.org/"),
          doi("10.1063/1.4812323", "Project paper"),
          doi("10.1038/sdata.2018.65", "DFPT paper"),
          link(
            "AWS Open Data",
            "https://docs.materialsproject.org/downloading-data/aws-opendata",
          ),
          link("Terms", "https://materialsproject.org/about/terms"),
        ],
      },
      {
        name: "MP Harmonic v1.1",
        method: "DFT",
        description:
          "Materials Project Phonon v1.1 covers 26,413 compounds. Studio imports published harmonic paths and frequencies derived from pheasy force constants in batches. These files omit eigenvectors.",
        citation:
          "H. Sahasrabuddhe et al., Materials Project Phonon v1.1, Zenodo (2026).",
        license: "CC BY 4.0",
        links: [
          link("Zenodo files", "https://zenodo.org/records/20196565"),
          doi("10.5281/zenodo.20196565", "Dataset DOI"),
          studio("Import method", "scripts/expanded_data.py"),
          cc,
        ],
      },
      {
        name: "PhononBench-MP40",
        method: "MLP",
        description:
          "The source reports 46,899 completed MatterSim-v1.0.0-5M calculations. Studio reconstructs bands in batches with Phonopy from published force constants. Stability labels come from the original MLP workflow.",
        citation:
          "W.-K. Li, PhononBench-MP40 V1, Science Data Bank. W.-K. Li, Z.-F. Gao and Z.-Y. Lu, Chinese Physics B 35, 086301 (2026).",
        license: "CC BY 4.0",
        links: [
          doi("10.57760/sciencedb.38735", "Science Data Bank"),
          doi("10.1088/1674-1056/ae843f"),
          gh("Original workflow", "DreamLufei/phononbench_mp40"),
          studio("Data notes", "DATA.md"),
          cc,
        ],
      },
    ],
  },
  {
    id: "models",
    title: "Interatomic potentials",
    intro:
      "CHGNet, MACE and NEP89 supplied force constants for 336 examples across 16 crystals and seven strain settings. Cite the checkpoint used for each calculation. Model providers retain their own terms.",
    entries: [
      {
        name: "CHGNet v0.3.0",
        description:
          "The CHGNet ASE calculator supplies forces for the examples, BaTiO₃ energy scans and local predictions.",
        citation: "B. Deng et al., Nature Machine Intelligence 5, 1031 (2023).",
        license: "Modified BSD software license",
        links: [
          link("CHGNet", "https://chgnet.lbl.gov/"),
          doi("10.1038/s42256-023-00716-3"),
          gh("License", "CederGroupHub/chgnet/blob/main/LICENSE"),
        ],
      },
      {
        name: "MACE-MP-0b3 medium",
        description:
          "The double-precision MACE calculator supplies forces and energies for the reference calculations and local predictions.",
        citation:
          "I. Batatia et al., Journal of Chemical Physics 163, 184110 (2025).",
        license: "MIT for MACE and the 0b3 model",
        links: [
          gh("MACE", "ACEsuit/mace"),
          gh(
            "0b3 checkpoint",
            "ACEsuit/mace-foundations/releases/tag/mace_mp_0b3",
          ),
          doi("10.1063/5.0297006"),
        ],
      },
      {
        name: "NEP89 · 20250409",
        description:
          "Calorine evaluates the reference calculations. Studio’s browser energy evaluator loads NEP89 weights from the provider on request.",
        citation:
          "T. Liang et al., Nature Computational Science 6, 789–801 (2026). Z. Fan et al. (2022).",
        license:
          "GPUMD software uses GPLv3. Check the provider’s terms for weights.",
        links: [
          gh(
            "GPUMD v4.9 weights",
            "brucefan1983/GPUMD/tree/v4.9/potentials/nep/nep89_20250409",
          ),
          doi("10.1038/s43588-026-01009-6", "NEP89 paper"),
          doi("10.1063/5.0106617", "NEP method"),
          studio("Browser evaluator", "src/nep89.js"),
        ],
      },
      {
        name: "MatterSim-v1.0.0-5M",
        description:
          "The PhononBench-MP40 authors used this checkpoint for structural relaxation and forces. Studio uses the resulting force constants without running MatterSim again.",
        citation: "H. Yang et al., arXiv:2405.04967 (2024).",
        license: "MIT software license",
        links: [
          gh("MatterSim", "microsoft/mattersim"),
          link("Preprint", "https://arxiv.org/abs/2405.04967"),
          gh("MP40 workflow", "DreamLufei/phononbench_mp40"),
        ],
      },
      {
        name: "DPA4C",
        description:
          "The optional local adapter uses DeePMD-kit with a compatible crystal checkpoint supplied by the user.",
        license:
          "DeePMD-kit uses LGPLv3. Check the checkpoint terms separately.",
        links: [
          link(
            "DPA4C documentation",
            "https://docs.deepmodeling.com/projects/deepmd/en/latest/model/dpa4c.html",
          ),
          gh("DeePMD-kit", "deepmodeling/deepmd-kit"),
          studio("Local adapter", "scripts/predict.py"),
        ],
      },
      {
        name: "Custom NEP",
        description:
          "Local calculations can use a Calorine-compatible NEP potential supplied by the user. Cite its authors and training data.",
        links: [
          link("Calorine", "https://calorine.materialsmodeling.org/"),
          studio("Local adapter", "scripts/predict.py"),
        ],
      },
    ],
  },
  {
    id: "python",
    title: "Python and scientific software",
    intro:
      "These tools prepare the datasets, calculate reference examples and support optional local workflows.",
    entries: [
      {
        name: "Phonopy",
        description:
          "Generates atomic displacements, constructs force constants and reconstructs MP40 dispersions.",
        citation: "A. Togo (2023). A. Togo et al. (2023).",
        license: "BSD-3-Clause",
        links: [
          link("Documentation", "https://phonopy.github.io/phonopy/"),
          doi("10.7566/JPSJ.92.012001", "Phonopy paper"),
          doi("10.1088/1361-648X/acd831", "Methods paper"),
        ],
      },
      {
        name: "Atomic Simulation Environment · ASE",
        description:
          "Reads crystal structures, constructs reference cells and connects interatomic potentials to phonon calculations.",
        citation: "A. H. Larsen et al. (2017).",
        license: "LGPL-2.1-or-later",
        links: [
          link("ASE", "https://ase-lib.org/"),
          doi("10.1088/1361-648X/aa680e"),
        ],
      },
      {
        name: "SeeK-path",
        description:
          "Supplies reciprocal-space paths for local simulations and MP40 band reconstruction.",
        citation:
          "Y. Hinuma et al., Computational Materials Science 128, 140–184 (2017).",
        license: "MIT",
        links: [
          gh("SeeK-path", "materialscloud-org/seekpath"),
          doi("10.1016/j.commatsci.2016.10.015"),
        ],
      },
      {
        name: "spglib",
        description:
          "Provides the offline symmetry index, space-group assignments and international symbols.",
        citation: "A. Togo et al. (2024).",
        license: "BSD-3-Clause",
        links: [
          gh("spglib", "spglib/spglib"),
          doi("10.1080/27660400.2024.2384822"),
          studio("Notice", "public/spglib-license.txt"),
        ],
      },
      {
        name: "Calorine",
        description:
          "The CPUNEP calculator evaluates NEP models in Python and provides reference energies for the browser evaluator.",
        citation:
          "E. Lindgren et al., Journal of Open Source Software 9, 6264 (2024).",
        license: "MPL 2.0",
        links: [
          link("Calorine", "https://calorine.materialsmodeling.org/"),
          doi("10.21105/joss.06264"),
        ],
      },
      {
        name: "NumPy and PyTorch",
        description:
          "NumPy handles numerical arrays and force constants. PyTorch supports neural potential calculations.",
        license: "BSD-3-Clause",
        links: [
          link("NumPy", "https://numpy.org/"),
          link("PyTorch", "https://pytorch.org/"),
        ],
      },
      {
        name: "PyArrow and PyYAML",
        description:
          "PyArrow reads Phonix Parquet summaries. PyYAML parses published harmonic band files.",
        license: "Apache-2.0 for PyArrow · MIT for PyYAML",
        links: [
          link("Apache Arrow", "https://arrow.apache.org/docs/python/"),
          link("PyYAML", "https://pyyaml.org/wiki/PyYAML"),
        ],
      },
    ],
  },
  {
    id: "web",
    title: "Browser and development tools",
    intro:
      "The viewer runs in the browser. The published notices and package lock include indirect dependencies and exact versions.",
    entries: [
      {
        name: "Phononwebsite and Eigen",
        description:
          "Henrique Miranda and contributors provided dynamical-matrix routines, non-analytic corrections and the WebAssembly eigensolver built with Eigen.",
        license: "BSD-3-Clause for Phononwebsite · MPL 2.0 for Eigen",
        links: [
          gh("Source revision", phononwebsite.slice(0, -1)),
          gh(
            "Bundled routines",
            "TMM-Group/Phonon-Studio/tree/main/src/vendor",
          ),
          studio("Notice", "public/phononwebsite-LICENSE.txt"),
          link("Eigen", "https://libeigen.gitlab.io/"),
        ],
      },
      {
        name: "Moyo",
        description:
          "The @spglib/moyo-wasm package determines crystal symmetry, symmetry operations and Wyckoff positions for Γ-point analysis.",
        citation: "K. Shinohara (2026).",
        license: "MIT or Apache-2.0",
        links: [
          gh("Moyo", "spglib/moyo"),
          link(
            "WebAssembly package",
            "https://www.npmjs.com/package/@spglib/moyo-wasm",
          ),
          doi("10.6084/m9.figshare.31081162.v1", "Reference"),
          studio("MIT notice", "public/moyo-license.txt"),
        ],
      },
      {
        name: "React, React DOM and Lucide React",
        description:
          "React and React DOM manage the interface. Lucide provides the icons, including designs derived from Feather.",
        license: "MIT for React and Feather · ISC for Lucide",
        links: [
          gh("React", "facebook/react"),
          gh("Lucide", "lucide-icons/lucide"),
          gh("Feather", "feathericons/feather"),
        ],
      },
      {
        name: "js-yaml and fflate",
        description:
          "Read YAML, decompress calculation files and package generated structures into ZIP archives.",
        license: "MIT",
        links: [
          gh("js-yaml", "nodeca/js-yaml"),
          gh("fflate", "101arrowz/fflate"),
        ],
      },
      {
        name: "jsPDF, svg2pdf.js and gifenc",
        description:
          "Export vector PDF figures from SVG and encode animated GIFs.",
        license: "MIT",
        links: [
          gh("jsPDF", "parallax/jsPDF"),
          gh("svg2pdf.js", "yWorks/svg2pdf.js"),
          gh("gifenc", "mattdesl/gifenc"),
        ],
      },
      {
        name: "Inter and DejaVu Sans",
        description:
          "Fontsource provides variable Inter for interface text. Exported plots use a subset of DejaVu Sans for scientific labels.",
        license:
          "SIL OFL 1.1 for Inter · DejaVu and Bitstream Vera terms for DejaVu Sans",
        links: [
          gh("Inter", "rsms/inter"),
          link("Fontsource", "https://fontsource.org/fonts/inter"),
          link("DejaVu", "https://dejavu-fonts.github.io/"),
          studio("Inter terms", "public/inter-license.txt"),
          studio("DejaVu terms", "public/font-license.txt"),
        ],
      },
      {
        name: "Node.js, npm and Vite",
        description:
          "Node.js and npm run the build. Vite and its React plugin bundle the viewer.",
        license: "MIT for Node.js and Vite · Artistic-2.0 for npm CLI",
        links: [
          gh("Node.js", "nodejs/node"),
          gh("npm CLI", "npm/cli"),
          gh("Vite", "vitejs/vite"),
          gh("React plugin", "vitejs/vite-plugin-react"),
        ],
      },
      {
        name: "Playwright and Prettier",
        description:
          "Playwright checks browser interactions. Prettier formats the source code.",
        license: "Apache-2.0 for Playwright · MIT for Prettier",
        links: [
          gh("Playwright", "microsoft/playwright"),
          gh("Prettier", "prettier/prettier"),
        ],
      },
      {
        name: "GitHub Actions and Pages",
        description:
          "Actions builds the data, runs checks and publishes dated releases. Pages hosts the viewer.",
        links: [
          gh(
            "Workflows",
            "TMM-Group/Phonon-Studio/tree/main/.github/workflows",
          ),
          link("GitHub Pages", "https://pages.github.com/"),
          studio("Package lock", "package-lock.json"),
          link(
            "Package notices",
            "https://tmm-group.github.io/Phonon-Studio/licenses.txt",
          ),
        ],
      },
    ],
  },
  {
    id: "design",
    title: "Design and scientific references",
    intro:
      "These projects and publications informed the viewer, crystal controls, figure styles and scientific checks. Studio uses its own WebGL renderer.",
    entries: [
      {
        name: "Phononwebsite",
        description:
          "Henrique Miranda’s viewer inspired the linked dispersion and crystal views. Selecting a branch and q point shows atomic motion when eigenvectors are available.",
        links: [
          link(
            "Original viewer",
            "https://henriquemiranda.github.io/phononwebsite/phonon.html",
          ),
          gh("Source", "henriquemiranda/phononwebsite"),
        ],
      },
      {
        name: "MatterViz",
        description:
          "Janosh Riebesell and contributors inspired the coordination polyhedra and element-pair distance controls. MatterViz also supplied the Alloy color table.",
        license: "MIT",
        links: [
          gh("MatterViz", "janosh/matterviz"),
          gh("Polyhedra", matterviz + "polyhedra.ts"),
          gh("Bonds", matterviz + "bonding.ts"),
          gh("License", "janosh/matterviz/blob/main/license"),
        ],
      },
      {
        name: "PerovPilot, VESTA and Jmol",
        swatches: "elements",
        description:
          "VESTA inspired the lattice-axis shortcuts and bicolor cylinder option. VESTA and PerovPilot inspired the fractional display boundaries. PerovPilot’s palette module supplied the Jmol and VESTA colors from pymatgen, plus CPK and MOLCAS GV colors from mendeleev.",
        license: "MIT for the adapted palette tables",
        links: [
          gh(
            "PerovPilot",
            "TMM-Group/PerovPilot/blob/3edd77d44de9e0090a628534e76101bb3afda0a2/src/crystalPalette.js",
          ),
          link("VESTA", "https://jp-minerals.org/vesta/en/"),
          link("Jmol colors", "https://jmol.sourceforge.net/jscolors/"),
          gh("pymatgen", "materialsproject/pymatgen"),
          gh("mendeleev", "lmmentel/mendeleev"),
          studio("Palette notices", "public/crystal-palette-license.txt"),
        ],
      },
      {
        name: "Figure styles and accessible colors",
        swatches: "plots",
        description:
          "Studio offers Journal, Monochrome, Colorblind safe, Viridis and Studio plot presets. The colorblind-safe pair and optional element palette follow Okabe and Ito. The Viridis preset samples two colors from the scientific colormap. The Dark, Light, Dusk and Paper interface themes are defined in Studio’s stylesheet.",
        links: [
          link("Okabe–Ito", "https://jfly.uni-koeln.de/color/"),
          link("Viridis", "https://bids.github.io/colormap/"),
          studio("Interface themes", "src/style.css"),
          studio("Plot styles", "src/Chart.jsx"),
          studio("Element colors", "src/crystalPalette.js"),
        ],
      },
      {
        name: "Reciprocal-space paths and bond radii",
        description:
          "For missing point names, Studio compares all path endpoints with the Setyawan–Curtarolo convention. Bond suggestions use 53 covalent radii matching Cordero et al. and a 1.35 Å estimate for other elements.",
        citation:
          "W. Setyawan and S. Curtarolo (2010). B. Cordero et al. (2008).",
        links: [
          doi("10.1016/j.commatsci.2010.05.010", "Band paths"),
          doi("10.1039/B801115J", "Covalent radii"),
          studio("Path matching", "src/qpath.js"),
          studio("Bond rules", "src/bonds.js"),
        ],
      },
      {
        name: "Bilbao Crystallographic Server",
        description:
          "The SAM tool supplied the corundum reference for checking Γ-point selection rules. The Structure Data Converter & Editor inspired the amplitude scan and intermediate structure downloads.",
        citation: "E. Kroumova et al., Phase Transitions 76, 155–170 (2003).",
        links: [
          link("SAM", "https://cryst.ehu.eus/rep/sam.html"),
          doi("10.1080/0141159031000076110"),
          link(
            "Structure editor",
            "https://www.cryst.ehu.eus/cgi-bin/cryst/programs/mcif2vesta/index.php?blank=true",
          ),
        ],
      },
      {
        name: "spgrep-modulation",
        description:
          "A reference for symmetry-resolved distortions and isotropy subgroups. Studio independently generates structures along a single selected eigenvector.",
        license: "BSD-3-Clause",
        links: [
          gh("Source", "phonopy/spgrep-modulation"),
          link("Documentation", "https://phonopy.github.io/spgrep-modulation/"),
          gh("License", "phonopy/spgrep-modulation/blob/develop/LICENSE"),
        ],
      },
    ],
  },
];
