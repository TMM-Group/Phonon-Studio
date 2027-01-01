import { bondRadius, bondLimit, defaultCutoff, findBonds } from "./bonds.js";
import { paletteColors } from "./crystalPalette.js";
import { boundaryImages, repeatRange } from "./boundary.js";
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
export const countAtoms = (m, reps) =>
  reps.reduce((x, y) => x * y, m.types.length);
// Each line runs across the box exactly once, so shared edges never darken
// and a dashed pattern does not restart at every unit-cell intersection.
export function cellEdges(lattice, ranges, center, grid = false) {
  const ticks = ranges.map(([lo, hi]) => {
    const values = [lo];
    if (grid)
      for (let i = Math.floor(lo + 1e-8) + 1; i < hi - 1e-8; i++)
        values.push(i);
    return [...values, hi];
  });
  const edges = [];
  for (let axis = 0; axis < 3; axis++) {
    const u = (axis + 1) % 3,
      v = (axis + 2) % 3;
    for (const a of ticks[u])
      for (const b of ticks[v]) {
        for (const end of ranges[axis]) {
          const point = [];
          point[axis] = end;
          point[u] = a;
          point[v] = b;
          edges.push(...cart(point, lattice).map((x, k) => x - center[k]));
        }
      }
  }
  return new Float32Array(edges);
}

export function geometry(
  m,
  reps,
  cutoff = defaultCutoff,
  overrides = {},
  appearance = {},
) {
  const { scheme = "Studio", ranges, closed } = appearance;
  const box = ranges ?? repeatRange(reps);
  // Unwrapped input sites must stay inside the drawn box. The explicit
  // translation map also preserves their Bloch phases when moved by a cell.
  const wrap = m.pos.some((f) => f.some((x) => x < -1e-8 || x >= 1 - 1e-8));
  const boundary =
    ranges || closed || wrap ? boundaryImages(m, box, closed, true) : null;
  if (boundary?.error) throw new RangeError(boundary.error);
  const explicit = boundary?.images ?? null;
  const n = explicit ? explicit.length / 4 : countAtoms(m, reps),
    types = [...new Set(m.types)],
    atoms = new Float32Array(n * 7),
    sites = m.types.length,
    // One translation per repeated cell, also used by the Canvas fallback.
    cells = new Uint16Array(explicit ? 0 : (n / sites) * 3);
  const radiiList = m.types.map(bondRadius);
  // Keep search positions in double precision. The GPU copy can lose
  // boundary contacts at an exact user cutoff, especially in large repeats.
  const positions =
    cutoff > 0 && n <= bondLimit ? new Float64Array(3 * n) : null;
  const selected = paletteColors(scheme, types);
  const colors = Object.fromEntries(
    types.map((t, i) => [t, selected[t] || palette[i % palette.length]]),
  );
  const paletteRGB = m.types.map((t) =>
    colors[t]
      .slice(1)
      .match(/../g)
      .map((c) => parseInt(c, 16) / 255),
  );
  const min = [Infinity, Infinity, Infinity],
    max = min.map((t) => -t);
  // The Cartesian basis and all appearance values are invariant under translation.
  const basis = m.pos.map((r) => cart(r, m.lattice));
  const radii = radiiList.map((r) => Math.min(0.86, Math.max(0.17, r * 0.45)));
  const [A, B, C] = m.lattice;
  function place(id, k, dx, dy, dz) {
    const offset = id * 7;
    const x = basis[k][0] + dx,
      y = basis[k][1] + dy,
      z = basis[k][2] + dz;
    if (positions) {
      positions[id * 3] = x;
      positions[id * 3 + 1] = y;
      positions[id * 3 + 2] = z;
    }
    atoms[offset] = x;
    atoms[offset + 1] = y;
    atoms[offset + 2] = z;
    for (let j = 0; j < 3; j++) {
      min[j] = Math.min(min[j], atoms[offset + j]);
      max[j] = Math.max(max[j], atoms[offset + j]);
    }
    atoms[offset + 3] = radii[k];
    atoms.set(paletteRGB[k], offset + 4);
  }
  if (explicit) {
    for (let i = 0; i < n; i++) {
      const [a, b, c, k] = explicit.subarray(4 * i, 4 * i + 4);
      place(
        i,
        k,
        a * A[0] + b * B[0] + c * C[0],
        a * A[1] + b * B[1] + c * C[1],
        a * A[2] + b * B[2] + c * C[2],
      );
    }
  } else {
    let id = 0,
      cellIndex = 0;
    for (let a = 0; a < reps[0]; a++)
      for (let b = 0; b < reps[1]; b++)
        for (let c = 0; c < reps[2]; c++) {
          cells[cellIndex++] = a;
          cells[cellIndex++] = b;
          cells[cellIndex++] = c;
          const dx = a * A[0] + b * B[0] + c * C[0],
            dy = a * A[1] + b * B[1] + c * C[1],
            dz = a * A[2] + b * B[2] + c * C[2];
          for (let k = 0; k < sites; k++, id++) place(id, k, dx, dy, dz);
        }
  }
  const center = min.map((v, i) => (v + max[i]) / 2);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < 3; j++) atoms[i * 7 + j] -= center[j];
  const edges = cellEdges(m.lattice, box, center, appearance.grid);
  const contacts = positions
    ? findBonds(
        positions,
        explicit
          ? Array.from({ length: n }, (_, i) => m.types[explicit[4 * i + 3]])
          : m.types,
        types,
        cutoff,
        overrides,
      )
    : { bonds: new Uint32Array(0) };
  return {
    atoms,
    cells,
    explicit,
    colors,
    center,
    radii,
    paletteRGB,
    n,
    sites,
    reps,
    ...contacts,
    edges,
    custom: !!ranges,
    types,
  };
}
export function modes(g, u, q) {
  const out = new Float32Array(6 * g.n);
  if (!u) return out;
  if (g.explicit) {
    for (let i = 0; i < g.n; i++) {
      const [a, b, c, site] = g.explicit.subarray(4 * i, 4 * i + 4);
      const angle = 2 * Math.PI * (q[0] * a + q[1] * b + q[2] * c);
      const co = Math.cos(angle),
        si = Math.sin(angle);
      for (let j = 0; j < 3; j++) {
        const k = 6 * site + j;
        out[6 * i + j] = co * u[k] - si * u[k + 3];
        out[6 * i + j + 3] = si * u[k] + co * u[k + 3];
      }
    }
    return out;
  }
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
