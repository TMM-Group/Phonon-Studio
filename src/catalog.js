import { expandedSources } from "./expandedCatalog.js";
import { models } from "./potentials.js";
export const variant = (id) =>
  id.includes("volrelax") ? "Volume relaxed" : "Fixed volume";
export const unreliablePath = (n) =>
  [5, 8, 9, 12, 15, 38, 39, 40, 41].includes(n);
export const subscript = (formula) =>
  formula.replace(/\d/g, (n) => "₀₁₂₃₄₅₆₇₈₉"[n]);
export const repo = "https://github.com/TMM-Group/Phonon-Studio";
export const px = "https://phonix-db.org/ver2026.03.28.1/";
export const by = "https://creativecommons.org/licenses/by/4.0/";
export const sources = {
  PX: "Phonix",
  MP: "Materials Project",
  DB: "PhononDB",
  MPH: expandedSources.MPH.name,
  MP40: expandedSources.MP40.name,
  ML: "ML prediction",
  file: "Local file",
};
export const featured = [
  ["2534", "GaAs", "PX", "Gallium arsenide", "phonix-gaas"],
  ["149", "Si", "DB", "Silicon", "si"],
  ["5020", "BaTiO3", "MP", "Barium titanate"],
  ["830", "GaN", "MP", "Gallium nitride"],
  ["1265", "MgO", "MP", "Magnesium oxide"],
  ["22862", "NaCl", "MP", "Sodium chloride"],
  ["2534", "GaAs", "MP", "Gallium arsenide"],
];
export function pxUrl(id) {
  const end = Math.ceil(parseInt(id) / 1000) * 1000;
  const pad = (v) => String(v).padStart(7, "0");
  return px + "data_" + pad(end - 999) + "-" + pad(end) + "/mp-" + id + ".html";
}
export function record(row) {
  const [id, formula, source, title, local, mdr] = row;
  if (row.expanded)
    return { id, formula, source, title: sources[source], ...row.expanded };
  const url = local
    ? "data/" + local + ".json.gz"
    : source === "DB"
      ? "https://henriquemiranda.github.io/phononwebsite/data/phonondb2017/mp-" +
        id +
        ".json.gz"
      : source === "MP"
        ? "https://materialsproject-parsed.s3.amazonaws.com/ph-bandstructures/dfpt/mp-" +
          id +
          ".json.gz"
        : null;
  return { id, formula, source, title: title || sources[source], url, mdr };
}
export function originalRecord(s) {
  if (expandedSources[s.source]) return expandedSources[s.source].url;
  if (s.archiveId)
    return "https://huggingface.co/datasets/phonix-db/phonix-full";
  if (s.source === "PX") return s.id ? pxUrl(s.id) : px;
  if (s.source === "MP")
    return "https://materialsproject.org/materials/mp-" + s.id;
  if (s.source !== "DB") return null;
  if (s.id === "149")
    return "https://mdr.nims.go.jp/datasets/634c64a4-2849-47ae-9011-f53d1cf6bcac";
  return s.mdr
    ? "https://mdr.nims.go.jp/concern/datasets/" + s.mdr
    : "https://doi.org/10.48505/nims.4197";
}
export function credit(s, m) {
  const id = s.id ? "mp-" + s.id : "";
  const map = {
    PX: [
      "M. Ohnishi et al., Phonix " +
        (s.archiveId
          ? "v2026.03.28, archived mp-" +
            s.archiveId +
            " (before the Born charge correction)"
          : "v2026.03.28.1") +
        ", npj Comput. Mater. 12, 150 (2026). DOI 10.1038/s41524-026-02033-w. Data supplied as is without warranty.",
      originalRecord(s),
      by,
    ],
    MP: [
      "Materials Project, Lawrence Berkeley National Laboratory. A. Jain et al., DOI 10.1063/1.4812323. G. Petretto et al., Sci. Data 5, 180065 (2018). DOI 10.1038/sdata.2018.65.",
      originalRecord(s),
      "https://materialsproject.org/about/terms · Verify the data batch. Standard license where applicable, CC BY 4.0 " +
        by,
    ],
    DB: [
      "A. Togo, PhononDB at NIMS, DOI 10.48505/nims.4197. Runtime conversion by H. P. C. Miranda et al.",
      originalRecord(s),
      s.id === "149"
        ? by
        : "Verify the original NIMS Rights statement before reuse. Where applicable, CC BY 4.0 " +
          by,
    ],
    MPH: [
      expandedSources.MPH.citation +
        " DFT harmonic bands; published path frequencies. Source archive: " +
        s.original,
      originalRecord(s),
      by,
    ],
    MP40: [
      expandedSources.MP40.citation +
        " MLP: MatterSim-v1.0.0-5M. Reconstructed using Phonopy from published force constants; workflow label: " +
        s.status +
        ". Source YAML: " +
        s.original,
      originalRecord(s),
      by,
    ],
    ML: [
      (models[s.model]?.credit || "ML prediction") +
        " Finite displacements with Phonopy, 3 × 3 × 3 supercell. No NAC or relaxation.",
      models[s.model]?.url,
      "",
    ],
    file: [
      "User-provided data. Check the original source and reuse terms before sharing.",
      "",
      "",
    ],
  };
  const [cite, url, license] = map[s.source];
  return [
    s.formula || m.formula,
    id,
    s.title,
    cite,
    url,
    license === by ? "CC BY 4.0" : null,
    license,
    "Replotted and unit-converted in Phonon Studio, TMM Group.",
    m.vectors ? "Mode amplitudes normalized for display." : null,
    repo,
  ]
    .filter(Boolean)
    .join(" ");
}
