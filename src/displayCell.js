// Moyo's column-major arrays are row matrices in Studio's row-vector basis.
// Keep this module independent of the viewer and its numerical solvers.
const finite = (v, n) =>
  (Array.isArray(v) || ArrayBuffer.isView(v)) &&
  v.length === n &&
  Array.from(v).every(Number.isFinite);
const triple = (v) => finite(v, 3);
const rows = (a) => [0, 3, 6].map((i) => Array.from(a.slice(i, i + 3)));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const det = ([a, b, c]) => dot(a, cross(b, c));
const multiply = (v, matrix) =>
  [0, 1, 2].map(
    (j) => v[0] * matrix[0][j] + v[1] * matrix[1][j] + v[2] * matrix[2][j],
  );
const difference = (a, b) => a.map((x, k) => x - b[k]);
const periodic = (x) => x - Math.round(x);

// d Z³ is contained in Z³ T, so the small cube [0,d)³ contains every
// coset representative. Use exact integer residues of n adj(T) modulo d.
function representatives(adjugate, d) {
  const seen = new Set(),
    shifts = [];
  for (let a = 0; a < d; a++)
    for (let b = 0; b < d; b++)
      for (let c = 0; c < d; c++) {
        const n = [a, b, c];
        const key = multiply(n, adjugate)
          .map((t) => ((t % d) + d) % d)
          .join(",");
        if (!seen.has(key)) {
          seen.add(key);
          shifts.push(n);
        }
      }
  return shifts;
}

// Verify a one-to-one match, allowing Moyo to reorder sites and refine
// coordinates slightly. Its idealized positions never enter the renderer.
function verifySites(cell, std, codes, tolerance) {
  const taken = new Uint8Array(cell.pos.length);
  for (const [i, f] of cell.pos.entries()) {
    const code = codes.get(cell.types[i]);
    let match = -1;
    for (let j = 0; j < std.positions.length; j++) {
      if (taken[j] || std.numbers[j] !== code) continue;
      const v = std.positions[j];
      if (Math.abs(periodic(f[0] - v[0])) > 0.1) continue;
      const delta = difference(f, v).map(periodic);
      if (Math.hypot(...multiply(delta, cell.lattice)) <= tolerance) {
        match = j;
        break;
      }
    }
    if (match < 0) return false;
    taken[match] = 1;
  }
  return true;
}

export function conventionalDisplay(m, r) {
  const std = r?.std_cell;
  if (
    !m ||
    !Array.isArray(m.lattice) ||
    m.lattice.length !== 3 ||
    !m.lattice.every(triple) ||
    !Array.isArray(m.types) ||
    !m.types.length ||
    m.types.length > 2048 ||
    !m.types.every((t) => typeof t === "string" && t) ||
    !Array.isArray(m.pos) ||
    m.pos.length !== m.types.length ||
    !m.pos.every(triple) ||
    !finite(r?.std_linear, 9) ||
    !finite(r.std_rotation_matrix, 9) ||
    !triple(r.std_origin_shift) ||
    !finite(std?.lattice?.basis, 9)
  )
    return null;

  if (
    r.std_linear.some(
      (v) => Math.abs(v - Math.round(v)) > 1e-9 || Math.abs(v) > 1024,
    )
  )
    return null;
  const transform = rows(r.std_linear).map((v) => v.map(Math.round));
  const multiplicity = det(transform);
  if (multiplicity < 1 || multiplicity > 4 || !(det(m.lattice) > 1e-9))
    return null;
  const count = m.pos.length * multiplicity;
  if (
    !Array.isArray(std.positions) ||
    std.positions.length !== count ||
    !std.positions.every(triple) ||
    !finite(std.numbers, count)
  )
    return null;
  const rotation = rows(r.std_rotation_matrix);
  if (
    Math.abs(det(rotation) - 1) > 1e-8 ||
    rotation.some((v, i) =>
      rotation.some((w, j) => Math.abs(dot(v, w) - Number(i === j)) > 1e-8),
    )
  )
    return null;

  const lattice = transform.map((t) =>
    multiply(multiply(t, m.lattice), rotation),
  );
  const ideal = rows(std.lattice.basis);
  const tolerance =
    Number.isFinite(r.symprec) && r.symprec > 0
      ? Math.min(0.002, 2 * r.symprec)
      : 1e-6;
  if (
    !(det(ideal) > 1e-9) ||
    lattice.some(
      (v, i) =>
        !triple(v) || Math.hypot(...difference(v, ideal[i])) > tolerance,
    )
  )
    return null;

  const [a, b, c] = transform;
  const cofactor = [cross(b, c), cross(c, a), cross(a, b)];
  const adjugate = [0, 1, 2].map((j) => cofactor.map((v) => v[j]));
  const shifts = representatives(adjugate, multiplicity);
  if (shifts.length !== multiplicity) return null;
  const cell = {
    lattice,
    types: [],
    pos: [],
    transform,
    rotation,
    images: [],
    multiplicity,
  };
  for (const [site, f] of m.pos.entries()) {
    for (const n of shifts) {
      const u = multiply(
        n.map((v, j) => f[j] - r.std_origin_shift[j] + v),
        adjugate,
      ).map((v) => v / multiplicity);
      if (!triple(u)) return null;
      // Wrapping by one display cell changes the original image by one row
      // of T. Keep that translation so a finite-q mode remains in phase.
      const wrap = u.map((x) =>
        Math.abs(periodic(x)) < 1e-12 ? Math.round(x) : Math.floor(x),
      );
      const shift = difference(n, multiply(wrap, transform));
      if (!shift.every(Number.isSafeInteger)) return null;
      cell.pos.push(
        difference(u, wrap).map((x) => (Math.abs(x) < 1e-12 ? 0 : x)),
      );
      cell.types.push(m.types[site]);
      cell.images.push([...shift, site]);
    }
  }
  const codes = new Map([...new Set(m.types)].map((t, i) => [t, i + 1]));
  return verifySites(cell, std, codes, tolerance) ? cell : null;
}

export function displayMode(cell, mode) {
  if (!cell || !mode) return mode;
  const { images, rotation, transform, multiplicity } = cell;
  const { q, vector } = mode;
  if (!triple(q) || !finite(vector, (6 * images.length) / multiplicity))
    return null;
  const out = new Float32Array(6 * images.length);
  for (const [i, image] of images.entries()) {
    const k = 6 * image[3];
    const phase = 2 * Math.PI * periodic(dot(q, image));
    const cos = Math.cos(phase),
      sin = Math.sin(phase);
    const re = multiply(vector.slice(k, k + 3), rotation);
    const im = multiply(vector.slice(k + 3, k + 6), rotation);
    for (let j = 0; j < 3; j++) {
      out[6 * i + j] = cos * re[j] - sin * im[j];
      out[6 * i + j + 3] = sin * re[j] + cos * im[j];
    }
  }
  return { ...mode, q: transform.map((v) => dot(v, q)), vector: out };
}
