export const repo = "https://github.com/TMM-Group/Phonon-Studio";
export const px = "https://phonix-db.org/ver2026.03.28.1/";
export const by = "https://creativecommons.org/licenses/by/4.0/";
export const sources = {
  PX: "Phonix",
  MP: "Materials Project",
  DB: "PhononDB",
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
  const [id, formula, source, title, local] = row;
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
  return { id, formula, source, title: title || sources[source], url };
}
export function credit(s, m) {
  const id = s.id ? "mp-" + s.id : "";
  const map = {
    PX: [
      "M. Ohnishi et al., Phonix v2026.03.28.1, npj Comput. Mater. 12, 150 (2026). DOI 10.1038/s41524-026-02033-w.",
      id ? pxUrl(s.id) : px,
      by,
    ],
    MP: [
      "Materials Project, Lawrence Berkeley National Laboratory. G. Petretto et al., Sci. Data 5, 180065 (2018). DOI 10.1038/sdata.2018.65.",
      "https://materialsproject.org/materials/" + id,
      "https://materialsproject.org/about/terms",
    ],
    DB: [
      "A. Togo, PhononDB at NIMS, DOI 10.48505/nims.4197. Runtime conversion by H. P. C. Miranda et al.",
      s.id === "149"
        ? "https://mdr.nims.go.jp/datasets/634c64a4-2849-47ae-9011-f53d1cf6bcac"
        : "https://doi.org/10.48505/nims.4197",
      by,
    ],
    ML: [
      "Experimental strain regression trained on CHGNet v0.3.0 forces with Phonopy. B. Deng et al., Nat. Mach. Intell. 5, 1031 (2023). No NAC.",
      "https://chgnet.lbl.gov/",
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
    "Replotted and unit-converted in Phonon Studio, TMM Group. Mode amplitudes normalized for display.",
    repo,
  ]
    .filter(Boolean)
    .join(" ");
}
