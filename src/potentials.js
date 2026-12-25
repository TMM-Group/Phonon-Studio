export const structures = {
  BaTiO3: ["Cubic perovskite", "a = 4.000"],
  SrTiO3: ["Cubic perovskite", "a = 3.905"],
  PbTiO3: ["Cubic perovskite", "a = 3.970"],
  KTaO3: ["Cubic perovskite", "a = 3.989"],
  Si: ["Diamond cubic", "a = 5.431"],
  GaAs: ["Zinc blende", "a = 5.653"],
  C: ["Diamond cubic", "a = 3.567"],
  Ge: ["Diamond cubic", "a = 5.658"],
  SiC: ["3C zinc blende", "a = 4.360"],
  MgO: ["Rock salt", "a = 4.212"],
  NaCl: ["Rock salt", "a = 5.640"],
  GaN: ["Wurtzite", "a = 3.189, c = 5.185"],
  AlN: ["Wurtzite", "a = 3.112, c = 4.982"],
  ZnO: ["Wurtzite", "a = 3.250, c = 5.207"],
  Cu: ["Face-centered cubic", "a = 3.615"],
  Al: ["Face-centered cubic", "a = 4.050"],
};
const all = Object.keys(structures);
export const models = {
  chgnet: {
    name: "CHGNet",
    examples: all,
    url: "https://chgnet.lbl.gov/",
    local: "Uses the bundled v0.3.0 checkpoint.",
    credit: "CHGNet v0.3.0, B. Deng et al., Nat. Mach. Intell. 5, 1031 (2023).",
  },
  mace: {
    name: "MACE-MP-0b3",
    examples: all,
    url: "https://github.com/ACEsuit/mace-foundations",
    local: "The medium weights download on first use.",
    credit: "MACE-MP-0b3 medium, I. Batatia et al., arXiv:2401.00096.",
  },
  nep89: {
    name: "NEP89",
    examples: all,
    url: "https://github.com/brucefan1983/GPUMD/tree/v4.9/potentials/nep/nep89_20250409",
    local: "Supply the NEP89 model from GPUMD v4.9 for Calorine.",
    weights: "nep89_20250409.txt",
    credit: "GPUMD NEP89 (20250409) evaluated with Calorine 4.1.",
  },
  dpa4c: {
    name: "DPA4C",
    url: "https://docs.deepmodeling.com/projects/deepmd/en/latest/model/dpa4c.html",
    weights: "frozen_model.pt2",
    local:
      "Provide your own compatible DeePMD-kit .pt2 model for crystals. Weights are not included.",
  },
  nep: {
    name: "Custom NEP",
    url: "https://calorine.materialsmodeling.org/",
    weights: "nep.txt",
    local: "Supply a Calorine-compatible NEP potential for your elements.",
  },
};
