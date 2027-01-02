import { conventionalDisplay } from "./displayCell.js";
import names from "./spacegroups.js";

export const symbol = (n) =>
  names[n]?.replace(/_(\d)/g, (_, i) => "₀₁₂₃₄₅₆₇₈₉"[i]) || "—";
export function crystalSystem(n) {
  if (!n) return "";
  return [
    "Triclinic",
    "Monoclinic",
    "Orthorhombic",
    "Tetragonal",
    "Trigonal",
    "Hexagonal",
    "Cubic",
  ][[2, 15, 74, 142, 167, 194, 230].findIndex((end) => n <= end)];
}
export function parameters(lattice) {
  const lengths = lattice.map((row) => Math.hypot(...row));
  const angles = lengths.map((_, i) => {
    const a = (i + 1) % 3,
      b = (i + 2) % 3;
    const cos =
      lattice[a].reduce((s, x, j) => s + x * lattice[b][j], 0) /
      (lengths[a] * lengths[b]);
    return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
  });
  const [[a, b, c], [d, e, f], [g, h, i]] = lattice;
  return {
    lengths,
    angles,
    volume: Math.abs(
      a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g),
    ),
  };
}
export function conciseCell(cell) {
  const [a, b, c] = cell.lengths.map((t) => t.toFixed(4));
  if (a === b && b === c) return "a = b = c = " + a + " Å";
  if (a === b) return "a = b = " + a + " · c = " + c + " Å";
  return "a = " + a + " · b = " + b + " · c = " + c + " Å";
}
export function conciseAngles(cell) {
  return cell.angles
    .map((v, i) => "αβγ"[i] + " = " + Number(v.toFixed(3)) + "°")
    .join(" · ");
}
// Classify the cell behind the repeats. The number of sites in a file can
// describe a primitive cell, a centered conventional cell, or a supercell.
export function cellLabel(result, conventional = false) {
  if (!result) return "";
  const { display, originalSites, primitiveSites, sites } = result;
  if (conventional) return display ? "Conventional cell" : "";
  if (!primitiveSites || !originalSites || originalSites % primitiveSites)
    return "";
  if (originalSites === primitiveSites) return "Primitive cell";
  // Site count alone cannot distinguish a conventional cell from a sheared
  // supercell of equal volume. A validated signed permutation preserves axes.
  if (originalSites === sites) {
    if (!display) return "";
    if (display.transform.every((row) => Math.hypot(...row) === 1))
      return "Conventional cell";
  }
  return "Supercell";
}
export function analyzeInput(analyze, { lattice, types, pos }) {
  const codes = new Map([...new Set(types)].map((name, i) => [name, i + 1]));
  const r = analyze(
    JSON.stringify({
      lattice: { basis: lattice.flat() },
      positions: pos,
      numbers: types.map((k) => codes.get(k)),
    }),
    0.001,
    "Standard",
  );
  const b = r.std_cell.lattice.basis;
  return {
    display: conventionalDisplay({ lattice, types, pos }, r),
    number: r.number,
    conventional: parameters([b.slice(0, 3), b.slice(3, 6), b.slice(6, 9)]),
    sites: r.std_cell.positions.length,
    originalSites: types.length,
    primitiveSites: r.prim_std_cell?.positions.length,
    precision: r.symprec,
    pearson: r.pearson_symbol,
  };
}
export function groupAt(index, source, id) {
  const value = index?.[source]?.[id];
  if (source === "PX" && !value) {
    const options = index?.variants?.[id],
      key = id.split("-")[0];
    if (options)
      return {
        options,
        kind: "Different groups reported in the Phonix archive",
      };
    const other = groupAt(index, "DB", key) || groupAt(index, "MP", key);
    return other && { ...other, reference: true };
  }
  const kind =
    source === "PX"
      ? "Phonix archive"
      : source === "MP"
        ? "MP DFPT structure"
        : source === "MPH"
          ? "MP harmonic source structure"
          : source === "MP40"
            ? "MP40 reported space group (source structure)"
            : index?.nims?.has(id)
              ? "NIMS directory"
              : "PhononDB structure";
  return value ? { number: value, kind } : null;
}
