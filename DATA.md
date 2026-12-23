# Data and software notices

Phonon Studio is an independent visualization tool by TMM Group. Data providers have not endorsed it. The site carries two sample calculations, compact indexes and three experimental regression models. Other original calculations stay at their sources or on your own device. Counts below refer to records in a snapshot dated 23 December 2026. Several sources describe the same MP IDs.

## Phonix

M. Ohnishi et al., [Database and deep-learning scalability of anharmonic phonon properties by automated brute-force first-principles calculations](https://doi.org/10.1038/s41524-026-02033-w), *npj Computational Materials* **12**, 150 (2026). [Phonix v2026.03.28.1](https://phonix-db.org/ver2026.03.28.1/index.html), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Data provided as is without warranty.

- The [public manifest](https://phonix-db.org/ver2026.03.28.1/tar/manifest.csv) has 28,094 calculations for 20,956 distinct MP IDs. We retain the public ID and calculation type, derive the batch from the numeric ID and infer formulas where a matching MP or PhononDB index row exists. Check the original for phase, formula and simulation parameters.
- The [GaAs example](https://phonix-db.org/ver2026.03.28.1/data_0002001-0003000/mp-2534.html) is the publicly displayed [harmonic mode JSON](https://phonix-db.org/ver2026.03.28.1/files/data_0002001-0003000/mp-2534/harmonic/GaAs.json) compressed without editing the source numbers. We convert frequencies from inverse centimeters, normalize mode amplitudes for animation, identify segment breaks, and redraw the bands. The original eigenvector convention and ordering are retained.
- **Known issue**. The release flags incorrect paths and labels in 3,635 records in space groups 5, 8, 9, 12, 15 and 38–41. Check the original calculation before use. For the bundled GaAs record the reported space group is 216.
- Follow the [terms](https://phonix-db.org/terms.html) and [official download instructions](https://phonix-db.org/download.html). Use the public manifest and authenticated archives for bulk access. Do not crawl material pages, exceed transfer limits, or publish account credentials. Login is needed for archives and summary.csv. Phonon Studio uses no shared key.

## PhononDB

Atsushi Togo, [MDR Phonon Calculation Database](https://doi.org/10.48505/nims.4197), NIMS, with [official links](https://github.com/atztogo/phonondb). The bundled [Si calculation, materials ID 149](https://mdr.nims.go.jp/datasets/634c64a4-2849-47ae-9011-f53d1cf6bcac?locale=en) is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

H. P. C. Miranda and contributors converted the [runtime data and index](https://github.com/henriquemiranda/phononwebsite/tree/cc5d0c7801bcef5b1b43c67fbaa7c4e2d1806b5f/data/phonondb2017). The catalog indexes 9,970 entries. For 9,788 we matched the MP ID to [A. Togo’s NIMS directory](https://github.com/atztogo/phonondb/blob/main/mdr/phonondb/README.md). The other 182 point to the collection. An ID match does not establish an identical calculation, phase or license. For non-bundled entries, verify the record and its Rights field before publishing. The Si example preserves their compressed data. The viewer reconstructs the dynamical matrix, diagonalizes it along the path, changes frequency units and normalizes displacements. Check the rights notice for each original record before sharing. Credit the individual calculation and the converter.

## Materials Project

[Materials Project](https://materialsproject.org/), Lawrence Berkeley National Laboratory. A. Jain et al., [APL Materials **1**, 011002 (2013)](https://doi.org/10.1063/1.4812323). For the DFPT dataset cite G. Petretto et al., [Scientific Data **5**, 180065 (2018)](https://doi.org/10.1038/sdata.2018.65).

The 1,515-entry [Phononwebsite index](https://github.com/henriquemiranda/phononwebsite/blob/cc5d0c7801bcef5b1b43c67fbaa7c4e2d1806b5f/data/mpdb/models.json) was compacted and unit stoichiometric coefficients were omitted. Selected DFPT records are requested on demand from [MP AWS Open Data](https://docs.materialsproject.org/downloading-data/aws-opendata). See [MP terms](https://materialsproject.org/about/terms). Retain attribution and indicate any changes to CC BY 4.0 data. Verify batch and contributor terms before redistribution. This viewer does not query GNoME or MPContribs. Do not assume a CC BY grant for every MP contribution. The viewer converts the band layout and normalizes complex displacements. It supplies no MP API key. The AWS documentation makes these files subject to MP terms. We could not independently retrieve the live text of the terms when preparing this release, so an MP record is linked to its terms without assigning a blanket license. The [HEAS reproduction of the terms](https://heas.labs.gt.ac.cn/document/legal) lists [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) as the standard grant, includes exceptions, and asks users to contact MP for acknowledgement guidance before repackaging and publicly redistributing MP data. Check the current terms and contact [Materials Project](https://registry.opendata.aws/materials-project/) before creating a public data package or mirror. The deployed site contains no MP DFPT spectra.

## Figures, models and software

Retain attribution when sharing adaptations. In particular, include the creator, record, version, DOI or source link, [license](https://creativecommons.org/licenses/by/4.0/), any supplied notices and your changes. A figure caption or an adjacent data availability section is a good place to put this. Keep this information with CSV files and movies as well. Embedded metadata may be lost during editing. Imported local files retain their original terms.

The strain models were generated here using [CHGNet](https://doi.org/10.1038/s42256-023-00716-3), ASE and [Phonopy](https://phonopy.github.io/phonopy/), from the ideal crystal parameters in scripts/train.py. They contain fitted force constant coefficients and geometry, with no neural network checkpoint. Their validation is described in the README.

The following software notices are separate from the data terms.

- [Phononwebsite](https://github.com/henriquemiranda/phononwebsite/tree/cc5d0c7801bcef5b1b43c67fbaa7c4e2d1806b5f), Henrique Miranda and contributors, [BSD-3-Clause](public/phononwebsite-LICENSE.txt). The four files in src/vendor are unmodified from this revision. The upstream [Eigen C++ wrapper](https://github.com/henriquemiranda/phononwebsite/blob/cc5d0c7801bcef5b1b43c67fbaa7c4e2d1806b5f/wasm/eigen_solver.cpp) is compiled into the embedded WebAssembly. See [Eigen](https://libeigen.gitlab.io/) and [MPL 2.0](https://www.mozilla.org/MPL/2.0/).
- [Inter](public/inter-license.txt) and [DejaVu Sans](public/font-license.txt). The latter was subset for plot labels. Other package notices are collected at build time.
