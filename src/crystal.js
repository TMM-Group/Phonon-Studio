import { cart, dot } from "./data.js";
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
    cells = new Float32Array(n * 3);
  const radiiList = m.types.map((t) => radii[t] || 1.35);
  const paletteRGB = m.types.map((t) =>
    palette[types.indexOf(t) % palette.length]
      .slice(1)
      .match(/../g)
      .map((c) => parseInt(c, 16) / 255),
  );
  const min = [Infinity, Infinity, Infinity],
    max = min.map((t) => -t);
  let id = 0;
  for (let a = 0; a < reps[0]; a++)
    for (let b = 0; b < reps[1]; b++)
      for (let c = 0; c < reps[2]; c++) {
        const t = [a, b, c];
        for (let k = 0; k < m.types.length; k++, id++) {
          const p = cart(
            m.pos[k].map((r, i) => t[i] + r),
            m.lattice,
          );
          for (let j = 0; j < 3; j++) {
            min[j] = Math.min(min[j], p[j]);
            max[j] = Math.max(max[j], p[j]);
            atoms[id * 7 + j] = p[j];
          }
          atoms[id * 7 + 3] = Math.min(
            0.86,
            Math.max(0.17, radiiList[k] * 0.45),
          );
          atoms.set(paletteRGB[k], id * 7 + 4);
          cells.set(t, id * 3);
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
  // Spatial hash, restricted to the 27 neighboring bins. Topology is static.
  const bins = new Map(),
    bonds = [];
  const size = 2 * cutoff * Math.max(...radiiList);
  if (n <= 24000)
    for (let i = 0; i < n; i++) {
      const x = atoms[7 * i],
        y = atoms[7 * i + 1],
        z = atoms[7 * i + 2];
      const a = Math.floor(x / size),
        b = Math.floor(y / size),
        c = Math.floor(z / size);
      for (let f = a - 1; f <= a + 1; f++)
        for (let g = b - 1; g <= b + 1; g++)
          for (let h = c - 1; h <= c + 1; h++) {
            const bin = bins.get(f + "," + g + "," + h);
            if (!bin) continue;
            for (const j of bin) {
              const r =
                (radiiList[i % m.types.length] +
                  radiiList[j % m.types.length]) *
                cutoff;
              const d =
                (x - atoms[7 * j]) ** 2 +
                (y - atoms[7 * j + 1]) ** 2 +
                (z - atoms[7 * j + 2]) ** 2;
              if (d > 0.01 && d < r * r) bonds.push(i, j);
            }
          }
      const key = a + "," + b + "," + c;
      if (!bins.has(key)) bins.set(key, []);
      bins.get(key).push(i);
    }
  return {
    atoms,
    cells,
    n,
    bonds: new Uint32Array(bonds),
    edges: new Float32Array(edges),
    types,
  };
}
export function modes(g, u, q) {
  const out = new Float32Array(6 * g.n);
  if (!u) return out;
  for (let i = 0; i < g.n; i++) {
    const angle = 2 * Math.PI * dot(q, g.cells.subarray(i * 3, i * 3 + 3)),
      c = Math.cos(angle),
      s = Math.sin(angle);
    const k = (i * 6) % u.length;
    for (let j = 0; j < 3; j++) {
      out[i * 6 + j] = c * u[k + j] - s * u[k + 3 + j];
      out[i * 6 + j + 3] = s * u[k + j] + c * u[k + 3 + j];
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
  function include(p, r) {
    for (let j = 0; j < 2; j++) {
      const v = dot(rot[j], p);
      lo[j] = Math.min(lo[j], v - r);
      hi[j] = Math.max(hi[j], v + r);
    }
  }
  for (let i = 0; i < g.n; i++)
    include(g.atoms.subarray(7 * i, 7 * i + 3), g.atoms[7 * i + 3]);
  if (cell)
    for (let i = 0; i < g.edges.length; i += 3)
      include(g.edges.subarray(i, i + 3), 0);
  return [
    Math.min(
      (w * 0.9) / (hi[0] - lo[0] + 0.44),
      (h * 0.86) / (hi[1] - lo[1] + 0.44),
    ),
    (hi[0] + lo[0]) / 2,
    (hi[1] + lo[1]) / 2,
  ];
}
