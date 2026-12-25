// Energy-only NEP4 evaluator for scalar, 4/2/1 models such as NEP89.
// Fan et al. (2022), https://arxiv.org/abs/2205.10046, Eqs. 1–11.
// All contractions are in real Cartesian coordinates, in double precision.
const elements =
  "H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og".split(
    " ",
  );
const norm2 = 5 / (4 * Math.PI);
const q222 = -4 * Math.sqrt(2 / 35) * norm2 ** 1.5;

function readModel(text) {
  let start = 0;
  function line(name, n) {
    const end = text.indexOf("\n", start);
    const fields = text.slice(start, end).trim().split(/\s+/);
    start = end + 1;
    if (
      end < 0 ||
      fields.shift() !== name ||
      fields.length !== n ||
      fields.some((x) => !Number.isFinite(+x))
    )
      throw Error("Invalid NEP4 " + name + " header.");
    return fields.map(Number);
  }
  const end = text.indexOf("\n");
  const [version, count, ...names] = text.slice(0, end).trim().split(/\s+/);
  start = end + 1;
  const N = names.length;
  const Z = names.map((t) => elements.indexOf(t) + 1);
  if (
    !["nep4_zbl", "nep4"].includes(version) ||
    !N ||
    N !== +count ||
    Z.includes(0) ||
    new Set(names).size !== N
  )
    throw Error(
      "Use an NEP4 potential with valid element names, e.g. NEP89 from GPUMD v4.9.",
    );
  const [inner, outer] = version === "nep4_zbl" ? line("zbl", 2) : [0, 0];
  const [rr, ra] = line("cutoff", 4);
  const [nr, na] = line("n_max", 2).map((v) => v + 1);
  const [kr, ka] = line("basis_size", 2).map((v) => v + 1);
  const [l, m, p] = line("l_max", 3);
  const [width, final] = line("ANN", 2);
  if (
    l !== 4 ||
    m !== 2 ||
    p !== 1 ||
    final !== 0 ||
    !(ra > 0 && rr >= ra && rr <= 30) ||
    (version === "nep4_zbl" && !(0 <= inner && inner < outer && outer <= rr)) ||
    ![nr, na, kr, ka].every((t) => Number.isInteger(t) && t >= 1 && t <= 32) ||
    !Number.isInteger(width) ||
    width < 1 ||
    width > 512
  )
    throw Error(
      "This evaluator needs an NEP4 model with l_max 4 2 1 and fixed cutoffs.",
    );
  const dim = nr + 6 * na,
    stride = (dim + 2) * width;
  const bias = stride * N,
    coeff = bias + 1,
    scales = coeff + (nr * kr + na * ka) * N * N;
  const size = scales + dim;
  if (size > text.length || size > 10000000)
    throw Error("NEP4 weight count exceeds file or browser limits.");
  // Stream numeric tokens to avoid allocating an array of ~1M strings.
  const values = new Float64Array(size);
  const tokens = /\S+/g;
  tokens.lastIndex = start;
  for (let i = 0; i < size; i++) {
    const token = tokens.exec(text);
    if (!token || !Number.isFinite((values[i] = Number(token[0]))))
      throw Error("Missing or invalid NEP4 parameter.");
  }
  if (tokens.exec(text)) throw Error("Unexpected data after NEP4 parameters.");
  const pairs = new Map();
  function coefficients(a, b) {
    const pair = a * N + b;
    if (!pairs.has(pair)) {
      const block = new Float64Array(nr * kr + na * ka);
      for (let i = 0; i < block.length; i++)
        block[i] = values[coeff + i * N * N + pair];
      pairs.set(pair, block);
    }
    return pairs.get(pair);
  }
  function site(t, q) {
    for (let d = 0; d < dim; d++) q[d] *= values[scales + d];
    let e = -values[bias],
      i = t * stride;
    const b = i + width * dim;
    for (let k = 0; k < width; k++) {
      let h = -values[b + k];
      for (let d = 0; d < dim; d++) h += q[d] * values[i++];
      e += values[b + width + k] * Math.tanh(h);
    }
    return e;
  }
  return {
    names,
    Z,
    inner,
    outer,
    rr,
    ra,
    nr,
    na,
    kr,
    ka,
    dim,
    coefficients,
    site,
  };
}

function zbl(r, a, b, inner, outer) {
  // Rounded inverse screening length (1 / 0.46848 Å) and Coulomb factor as in CPUNEP.
  const u = r * (a ** 0.23 + b ** 0.23) * 2.134563;
  const screen =
    0.18175 * Math.exp(-3.1998 * u) +
    0.50986 * Math.exp(-0.94229 * u) +
    0.28022 * Math.exp(-0.4029 * u) +
    0.02817 * Math.exp(-0.20162 * u);
  const cut =
    r <= inner
      ? 1
      : (1 + Math.cos((Math.PI * (r - inner)) / (outer - inner))) / 2;
  return (14.399645 * a * b * screen * cut) / r;
}

// Cosine-windowed Chebyshev basis, argument s = distance / cutoff.
function project(s, basis, c, offset, n, k, out) {
  const x = 2 * (s - 1) ** 2 - 1;
  const weight = (1 + Math.cos(Math.PI * s)) / 4;
  let a = 1,
    b = x;
  for (let j = 0; j < k; j++) {
    basis[j] = (1 + a) * weight;
    const next = 2 * x * b - a;
    a = b;
    b = next;
  }
  for (let h = 0; h < n; h++) {
    let sum = 0;
    for (let j = 0; j < k; j++) sum += basis[j] * c[offset++];
    out[h] = sum;
  }
}

// Real solid harmonics on the unit sphere. Normalization factors are
// absorbed into the power spectrum, so derivatives of P_l need no roots.
function harmonics(x, y, z, s) {
  const z2 = z * z,
    u = x * x - y * y,
    v = 2 * x * y,
    r = x * u - y * v,
    t = y * u + x * v;
  s[0] = x;
  s[1] = y;
  s[2] = z;
  s[3] = (3 * z2 - 1) / 2;
  s[4] = x * z;
  s[5] = y * z;
  s[6] = u;
  s[7] = v;
  s[8] = (z * (5 * z2 - 3)) / 2;
  s[9] = x * (5 * z2 - 1);
  s[10] = y * (5 * z2 - 1);
  s[11] = u * z;
  s[12] = v * z;
  s[13] = r;
  s[14] = t;
  s[15] = (35 * z2 * z2 - 30 * z2 + 3) / 8;
  s[16] = x * z * (7 * z2 - 3);
  s[17] = y * z * (7 * z2 - 3);
  s[18] = u * (7 * z2 - 1);
  s[19] = v * (7 * z2 - 1);
  s[20] = z * r;
  s[21] = z * t;
  s[22] = u * u - v * v;
  s[23] = 2 * u * v;
}

function angular(q, moments, nr, na) {
  const f = 1 / (4 * Math.PI);
  for (let n = 0; n < na; n++) {
    const s = moments[n],
      i = nr + n;
    const pair = (k) => s[k] ** 2 + s[k + 1] ** 2;
    q[i] = 3 * f * (pair(0) + s[2] ** 2);
    q[i + na] = 5 * f * (s[3] ** 2 + 3 * pair(4) + 0.75 * pair(6));
    q[i + 2 * na] =
      7 *
      f *
      (s[8] ** 2 +
        (3 / 8) * pair(9) +
        (15 / 4) * pair(11) +
        (5 / 8) * pair(13));
    q[i + 3 * na] =
      9 *
      f *
      (s[15] ** 2 +
        (5 / 8) * pair(16) +
        (5 / 16) * pair(18) +
        (35 / 8) * pair(20) +
        (35 / 64) * pair(22));
    // Wigner contractions in Cartesian form. The l=2 traceless tensor
    // T = sum_j g_j (3 u_j u_j' - I)/2 has one cubic invariant, det(T).
    const zz = s[3],
      xx = 0.75 * s[6] - zz / 2,
      yy = -zz - xx;
    const xz = 1.5 * s[4],
      yz = 1.5 * s[5],
      xy = 0.75 * s[7];
    q[i + 4 * na] =
      q222 *
      (xx * yy * zz +
        2 * xy * xz * yz -
        zz * xy * xy -
        yy * xz * xz -
        xx * yz * yz);
    q[i + 5 * na] = (7 / 15) * q[i] ** 2;
  }
}

function cross(a, b) {
  return [
    a[1] * b[2] - b[1] * a[2],
    a[2] * b[0] - b[2] * a[0],
    a[0] * b[1] - a[1] * b[0],
  ];
}
function vector(a) {
  return a?.length === 3 && a.every(Number.isFinite);
}
function imageRanges(cell, cutoff) {
  if (cell.length !== 3 || !cell.every(vector)) throw Error("Invalid lattice.");
  const normals = cell.map((_, k) =>
    cross(cell[(k + 1) % 3], cell[(k + 2) % 3]),
  );
  const volume = Math.abs(
    cell[0].reduce((a, v, i) => a + normals[0][i] * v, 0),
  );
  if (!Number.isFinite(volume) || volume < 1e-9)
    throw Error("Singular lattice.");
  const bounds = normals.map(
    (normal) => (Math.hypot(...normal) * cutoff) / volume,
  );
  if (bounds.reduce((p, v) => p * (1 + 2 * v), 1) > 100000)
    throw Error("Ill-conditioned cell. Reduce its basis or check units.");
  return bounds;
}

export function loadNEP(text) {
  const {
    names,
    Z,
    inner,
    outer,
    rr,
    ra,
    nr,
    na,
    kr,
    ka,
    dim,
    coefficients,
    site,
  } = readModel(text);
  function energy(lattice, types, fractionalCoordinates) {
    const [a, b, c] = lattice;
    const [rx, ry, rz] = imageRanges(lattice, rr);
    const N = types.length;
    if (
      !N ||
      fractionalCoordinates.length !== N ||
      !fractionalCoordinates.every(vector)
    )
      throw Error("Expected three finite fractional coordinates per atom.");
    const ids = types.map((name) => {
      const type = names.indexOf(name);
      if (type < 0) throw Error("No NEP weights for " + name + ".");
      return type;
    });
    const pos = fractionalCoordinates.map((row) =>
      row.map((x) => x - Math.floor(x)),
    );
    const basis = new Float64Array(Math.max(kr, ka));
    const g = new Float64Array(Math.max(nr, na));
    const s = new Float64Array(24);
    const moments = Array.from({ length: na }, () => new Float64Array(24));
    const q = new Float64Array(dim);
    let total = 0;
    for (let i = 0; i < N; i++) {
      const u = ids[i],
        p = pos[i];
      q.fill(0);
      for (const row of moments) row.fill(0);
      for (let j = 0; j < N; j++) {
        const v = ids[j],
          rj = pos[j];
        const X = rj[0] - p[0],
          Y = rj[1] - p[1],
          D = rj[2] - p[2];
        const left = Math.ceil(-rx - X),
          right = Math.floor(rx - X);
        if (left > right) continue;
        const lo = Math.ceil(-ry - Y),
          hi = Math.floor(ry - Y);
        if (lo > hi) continue;
        const first = Math.ceil(-rz - D),
          last = Math.floor(rz - D);
        if (first > last) continue;
        const weights = coefficients(u, v);
        for (let h = left; h <= right; h++)
          for (let k = lo; k <= hi; k++)
            for (let l = first; l <= last; l++) {
              if (i === j && h === 0 && k === 0 && l === 0) continue;
              const dx = (X + h) * a[0] + (Y + k) * b[0] + (D + l) * c[0];
              const dy = (X + h) * a[1] + (Y + k) * b[1] + (D + l) * c[1];
              const dz = (X + h) * a[2] + (Y + k) * b[2] + (D + l) * c[2];
              const r2 = dx * dx + dy * dy + dz * dz;
              if (r2 >= rr * rr) continue;
              if (r2 < 1e-14)
                throw Error("Coincident atoms in scan. Reduce the amplitude.");
              const r = Math.sqrt(r2);
              if (r < outer) total += 0.5 * zbl(r, Z[u], Z[v], inner, outer);
              project(r / rr, basis, weights, 0, nr, kr, g);
              for (let n = 0; n < nr; n++) q[n] += g[n];
              if (r >= ra) continue;
              project(r / ra, basis, weights, nr * kr, na, ka, g);
              harmonics(dx / r, dy / r, dz / r, s);
              for (let n = 0; n < na; n++) {
                const row = moments[n],
                  scale = g[n];
                for (let t = 0; t < 24; t++) row[t] += scale * s[t];
              }
            }
      }
      angular(q, moments, nr, na);
      total += site(u, q);
    }
    if (!Number.isFinite(total)) throw Error("Non-finite NEP energy.");
    return total;
  }
  return { energy };
}
