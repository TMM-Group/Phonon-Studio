import { cart } from "./data.js";
export const palette = [
  "#35e1ac",
  "#b38af7",
  "#ff9066",
  "#5cb3ff",
  "#ffcc48",
  "#f277bb",
  "#c6e1e4",
  "#addf68",
];
const radii = {
  H: 0.31,
  Li: 1.28,
  Na: 1.66,
  K: 2.03,
  Rb: 2.2,
  Cs: 2.44,
  Be: 0.96,
  Mg: 1.41,
  Ca: 1.76,
  Sr: 1.95,
  Ba: 2.15,
  B: 0.84,
  C: 0.76,
  N: 0.71,
  O: 0.66,
  F: 0.57,
  Al: 1.21,
  Si: 1.11,
  P: 1.07,
  S: 1.05,
  Cl: 1.02,
  Ti: 1.6,
  V: 1.53,
  Cr: 1.39,
  Mn: 1.39,
  Fe: 1.32,
  Co: 1.26,
  Ni: 1.24,
  Cu: 1.32,
  Zn: 1.22,
  Ga: 1.22,
  Ge: 1.2,
  As: 1.19,
  Se: 1.2,
  Br: 1.2,
  Zr: 1.75,
  Nb: 1.64,
  Mo: 1.54,
  Ag: 1.45,
  Cd: 1.44,
  In: 1.42,
  Sn: 1.39,
  Sb: 1.39,
  Te: 1.38,
  I: 1.39,
  La: 2.07,
  Hf: 1.75,
  Ta: 1.7,
  W: 1.62,
  Au: 1.36,
  Hg: 1.32,
  Pb: 1.46,
  Bi: 1.48,
};
export const countAtoms = (m, reps) =>
  reps.reduce((x, y) => x * y, m.types.length);
export function geometry(m, reps, cutoff = 1.15) {
  const n = countAtoms(m, reps),
    types = [...new Set(m.types)],
    atoms = new Float32Array(n * 7),
    sites = m.types.length,
    // One translation per repeated cell, also used by the Canvas fallback.
    cells = new Uint16Array((n / sites) * 3);
  const radiiList = m.types.map((t) => radii[t] || 1.35);
  const paletteRGB = m.types.map((t) =>
    palette[types.indexOf(t) % palette.length]
      .slice(1)
      .match(/../g)
      .map((c) => parseInt(c, 16) / 255),
  );
  const min = [Infinity, Infinity, Infinity],
    max = min.map((t) => -t);
  // The Cartesian basis and all appearance values are invariant under translation.
  const basis = m.pos.map((r) => cart(r, m.lattice));
  let id = 0,
    cellIndex = 0;
  const [A, B, C] = m.lattice;
  for (let a = 0; a < reps[0]; a++)
    for (let b = 0; b < reps[1]; b++)
      for (let c = 0; c < reps[2]; c++) {
        cells[cellIndex++] = a;
        cells[cellIndex++] = b;
        cells[cellIndex++] = c;
        const dx = a * A[0] + b * B[0] + c * C[0],
          dy = a * A[1] + b * B[1] + c * C[1],
          dz = a * A[2] + b * B[2] + c * C[2];
        for (let k = 0; k < sites; k++, id++) {
          const offset = id * 7;
          atoms[offset] = basis[k][0] + dx;
          atoms[offset + 1] = basis[k][1] + dy;
          atoms[offset + 2] = basis[k][2] + dz;
          for (let j = 0; j < 3; j++) {
            min[j] = Math.min(min[j], atoms[offset + j]);
            max[j] = Math.max(max[j], atoms[offset + j]);
          }
          atoms[offset + 3] = Math.min(
            0.86,
            Math.max(0.17, radiiList[k] * 0.45),
          );
          atoms.set(paletteRGB[k], offset + 4);
        }
      }
  const center = min.map((v, i) => (v + max[i]) / 2);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < 3; j++) atoms[i * 7 + j] -= center[j];
  const edges = [];
  for (let v = 0; v < 8; v++)
    for (let j = 0; j < 3; j++)
      if (!(v & (1 << j)))
        for (let u of [v, v | (1 << j)]) {
          edges.push(
            ...cart(
              reps.map((r, i) => ((u >> i) & 1) * r),
              m.lattice,
            ).map((t, i) => t - center[i]),
          );
        }
  const bonds =
    cutoff > 0 && n <= 24000
      ? findBonds(atoms, radiiList, cutoff, max, min)
      : new Uint32Array(0);
  return {
    atoms,
    cells,
    n,
    sites,
    reps,
    bonds,
    edges: new Float32Array(edges),
    types,
  };
}
// Each occupied bin heads a linked list of atom indices. Use a collision-free
// numeric key for normal cells, falling back to strings for oversized ranges.
function findBonds(atoms, radiiList, cutoff, max, min) {
  const n = atoms.length / 7,
    sites = radiiList.length,
    bins = new Map(),
    next = new Int32Array(n);
  const size = 2 * cutoff * Math.max(...radiiList);
  const span = Math.ceil(Math.max(...max.map((x, j) => x - min[j])) / size) + 5;
  const key =
    span ** 3 < Number.MAX_SAFE_INTEGER
      ? (a, b, c) => (a * span + b) * span + c
      : (a, b, c) => a + "," + b + "," + c;
  const bonds = [];
  for (let i = 0; i < n; i++) {
    const x = atoms[7 * i],
      y = atoms[7 * i + 1],
      z = atoms[7 * i + 2];
    const a = Math.floor(x / size),
      b = Math.floor(y / size),
      c = Math.floor(z / size);
    const ri = radiiList[i % sites];
    for (let f = a - 1; f <= a + 1; f++)
      for (let g = b - 1; g <= b + 1; g++)
        for (let h = c - 1; h <= c + 1; h++) {
          for (let j = bins.get(key(f, g, h)) ?? -1; j >= 0; j = next[j]) {
            const r = (ri + radiiList[j % sites]) * cutoff;
            const d =
              (x - atoms[7 * j]) ** 2 +
              (y - atoms[7 * j + 1]) ** 2 +
              (z - atoms[7 * j + 2]) ** 2;
            if (d > 0.01 && d < r * r) bonds.push(i, j);
          }
        }
    const k = key(a, b, c);
    next[i] = bins.get(k) ?? -1;
    bins.set(k, i);
  }
  return new Uint32Array(bonds);
}

export function modes(g, u, q) {
  const out = new Float32Array(6 * g.n);
  if (!u) return out;
  const count = g.sites ?? 1;
  for (let a = 0, i = 0; i < g.n; a += 3) {
    const angle =
        2 *
        Math.PI *
        (q[0] * g.cells[a] + q[1] * g.cells[a + 1] + q[2] * g.cells[a + 2]),
      c = Math.cos(angle),
      s = Math.sin(angle);
    for (let site = 0; site < count; site++, i++) {
      const k = (i * 6) % u.length;
      for (let j = 0; j < 3; j++) {
        out[i * 6 + j] = c * u[k + j] - s * u[k + 3 + j];
        out[i * 6 + j + 3] = s * u[k + j] + c * u[k + 3 + j];
      }
    }
  }
  return out;
}
export function camera(az, el, roll = 0) {
  const s = Math.sin(az),
    c = Math.cos(az),
    a = Math.cos(el),
    b = Math.sin(el);
  const X = [c, -s, 0],
    Y = [b * s, b * c, a],
    Z = [-a * s, -a * c, b];
  const v = Math.cos(roll),
    w = Math.sin(roll);
  return [
    X.map((t, i) => v * t - w * Y[i]),
    Y.map((t, i) => w * X[i] + v * t),
    Z,
  ];
}
export function fit(g, rot, w, h, cell) {
  let lo = [Infinity, Infinity],
    hi = [-Infinity, -Infinity];
  function include(p, offset, r) {
    for (let j = 0; j < 2; j++) {
      const axis = rot[j],
        v =
          axis[0] * p[offset] +
          axis[1] * p[offset + 1] +
          axis[2] * p[offset + 2];
      lo[j] = Math.min(lo[j], v - r);
      hi[j] = Math.max(hi[j], v + r);
    }
  }
  for (let i = 0; i < g.n; i++) include(g.atoms, 7 * i, g.atoms[7 * i + 3]);
  if (cell) for (let i = 0; i < g.edges.length; i += 3) include(g.edges, i, 0);
  return [
    Math.min(
      (w * 0.9) / (hi[0] - lo[0] + 0.44),
      (h * 0.86) / (hi[1] - lo[1] + 0.44),
    ),
    (hi[0] + lo[0]) / 2,
    (hi[1] + lo[1]) / 2,
  ];
}
