// Gamma-point factor groups. Moyo (see public/moyo-license.txt) supplies
// standard-setting operations and Wyckoff representatives at runtime.
// The characters below follow from the actions on the Cartesian axes,
// planar harmonics and their parity partners. No tabulated irreps are used.
const groups = {
  1: "C1",
  "-1": "Ci",
  2: "C2",
  m: "Cs",
  "2/m": "C2h",
  222: "D2",
  mm2: "C2v",
  mmm: "D2h",
  4: "C4",
  "-4": "S4",
  "4/m": "C4h",
  422: "D4",
  "4mm": "C4v",
  "-42m": "D2d",
  "4/mmm": "D4h",
  3: "C3",
  "-3": "S6",
  32: "D3",
  "3m": "C3v",
  "-3m": "D3d",
  6: "C6",
  "-6": "C3h",
  "6/m": "C6h",
  622: "D6",
  "6mm": "C6v",
  "-6m2": "D3h",
  "6/mmm": "D6h",
  23: "T",
  "m-3": "Th",
  432: "O",
  "-43m": "Td",
  "m-3m": "Oh",
};
const centrosymmetric = {
  Ci: "C1",
  C2h: "C2",
  D2h: "D2",
  C4h: "C4",
  D4h: "D4",
  S6: "C3",
  D3d: "D3",
  C6h: "C6",
  D6h: "D6",
  Th: "T",
  Oh: "O",
};
const I = [1, 0, 0, 0, 1, 0, 0, 0, 1],
  rt = Math.sqrt(3) / 2;
const hexBasis = [1, 0, 0, -0.5, rt, 0, 0, 0, 1];
const trace = (r) => r[0] + r[4] + r[8];
const inverse = (a) => {
  const [x, y, z, b, c, d, e, f, g] = a;
  const det = x * (c * g - d * f) - b * (y * g - z * f) + e * (y * d - z * c);
  return [
    c * g - d * f,
    z * f - y * g,
    y * d - z * c,
    d * e - b * g,
    x * g - z * e,
    b * z - x * d,
    b * f - c * e,
    y * e - x * f,
    x * c - b * y,
  ].map((v) => v / det);
};
const mul = (a, b) =>
  I.map((_, k) => {
    const i = k % 3,
      j = k - i;
    return a[i] * b[j] + a[i + 3] * b[j + 1] + a[i + 6] * b[j + 2];
  });
const apply = (r, v) =>
  [0, 1, 2].map((i) => r[i] * v[0] + r[i + 3] * v[1] + r[i + 6] * v[2]);
const conjugate = (a, r) => mul(mul(a, r), inverse(a));
const det = (r) =>
  Math.round(
    r[0] * (r[4] * r[8] - r[5] * r[7]) -
      r[3] * (r[1] * r[8] - r[2] * r[7]) +
      r[6] * (r[1] * r[5] - r[2] * r[4]),
  );
function check(
  test,
  msg = "Inconsistent symmetry data. Check the cell and tolerance.",
) {
  if (!test) throw Error(msg);
}
const integer = (x) => {
  const n = Math.round(x);
  check(Number.isFinite(x) && Math.abs(n - x) < 1e-6 && n >= 0);
  return n || 0;
};
function characters(name, r) {
  const d = det(r);
  if (centrosymmetric[name] || name === "C3h" || name === "D3h") {
    const horizontal = name === "C3h" || name === "D3h";
    // D3h = D3 × {E, σh}. The odd z component transforms as A2″.
    const factor = d;
    const proper = horizontal
      ? [...r.slice(0, 8), r[8] * d]
      : r.map((x) => x * d);
    const base = centrosymmetric[name] || (name === "C3h" ? "C3" : "D3");
    const out = {};
    for (const [key, value] of Object.entries(characters(base, proper))) {
      out[key + (horizontal ? "′" : "g")] = value;
      out[key + (horizontal ? "″" : "u")] = value * factor;
    }
    return out;
  }
  const x = r[0],
    y = r[4],
    z = r[8],
    e = x + y;
  const parity = d * z; // determinant of the xy-plane operation
  // Choose the C₂′ axes / σᵥ planes along nearest-neighbour bonds in
  // honeycomb layers, rotated 30° from a. This labels the wurtzite silent
  // modes B1 and the AB graphite layer-breathing mode B2g.
  const b4 = 2 * x * x - 1,
    b6 = parity * (4 * x * x * x - 3 * x);
  const e2 = e * e - 1 - parity;
  switch (name) {
    case "C1":
      return { A: 1 };
    case "Cs":
      return { "A′": 1, "A″": d };
    case "C2":
      return { A: 1, B: (trace(r) - 1) / 2 };
    case "D2":
      return { A: 1, B1: z, B2: y, B3: x };
    case "C2v":
      return { A1: 1, A2: d, B1: x, B2: y };
    case "C3":
      return { A: 1, E: e };
    case "C4":
      return { A: 1, B: b4, E: e };
    case "S4":
      return { A: 1, B: z, E: e };
    case "C6":
      return { A: 1, B: b6, E1: e, E2: e2 };
    case "D3":
    case "C3v":
      return { A1: 1, A2: parity, E: e };
    case "D4":
    case "C4v":
      return { A1: 1, A2: parity, B1: b4, B2: parity * b4, E: e };
    case "D2d":
      return { A1: 1, A2: parity, B1: d, B2: z, E: e };
    case "D6":
    case "C6v":
      return { A1: 1, A2: parity, B1: b6, B2: parity * b6, E1: e, E2: e2 };
    case "T":
    case "Td":
    case "O": {
      // E acts on diagonal traceless quadratics. T1 is axial in Td.
      const E = x * x + y * y + z * z - 1,
        T = d * trace(r);
      if (name === "T") return { A: 1, E, T };
      const p = [
        [0, 1],
        [1, 2],
        [0, 2],
      ].reduce((v, [i, j]) => {
        const axis = (k) => [0, 1, 2].find((a) => Math.abs(r[k * 3 + a]) > 0.9);
        return axis(i) > axis(j) ? -v : v;
      }, 1);
      return { A1: 1, A2: p, E, T1: T, T2: T * p };
    }
    default:
      throw Error("Unsupported point group.");
  }
}
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const dim = (rows, key) => sum(rows.map((r) => r.dim * r[key]));
const channels = ["ir", "raman", "hyper"];
const xyz = ["x", "y", "z"];
function tensorComponents(r) {
  const ir = xyz.map((axis, i) => [axis, r[i * 4]]),
    raman = [];
  for (const [i, j] of [
    [0, 0],
    [1, 1],
    [2, 2],
    [1, 2],
    [0, 2],
    [0, 1],
  ]) {
    const v = r[4 * i] * r[4 * j] + (i === j ? 0 : r[i * 3 + j] * r[j * 3 + i]);
    raman.push([xyz[i] + xyz[j], v]);
  }
  const hyper = ir.flatMap(([a, v]) =>
    raman.map(([pair, w]) => [a + "(" + pair + ")", v * w]),
  );
  return { ir, raman, hyper };
}
export function factorGroup(
  moyo,
  number,
  hall = moyo.space_group_type(number).hall_number,
) {
  const type = moyo.space_group_type(number);
  const pg = type.geometric_crystal_class;
  const name = groups[pg];
  const ops = moyo.operations_from_number(
    number,
    { type: "HallNumber", value: hall },
    false,
  );
  const first = characters(name, I);
  const rotations = new Map();
  for (const op of ops) {
    const key = op.rotation.join();
    if (!rotations.has(key)) {
      const R =
        type.crystal_family === "Hexagonal"
          ? conjugate(hexBasis, op.rotation)
          : op.rotation;
      const chars = characters(name, R);
      for (const k in chars) chars[k] = Math.round(chars[k]);
      rotations.set(key, {
        chars,
        tensor: tensorComponents(R),
        v: trace(op.rotation),
      });
    }
    op.rot = rotations.get(key);
  }
  const rotationsArray = [...rotations.values()];
  const order = rotations.size;
  const rows = Object.entries(first).map(([label, dim]) => {
    const average = (cb) =>
      sum(rotationsArray.map((o) => cb(o) * o.chars[label])) / order;
    // E pairs for cyclic groups and T/Th combine the two complex conjugate
    // 1-dimensional irreps. Their real character has squared norm 2.
    const norm = integer(average((o) => o.chars[label]));
    check(norm === 1 || norm === 2);
    const components = {};
    for (const ch of channels)
      components[ch] = rotationsArray[0].tensor[ch]
        .filter((_, i) => average((o) => o.tensor[ch][i][1]) > 1e-6)
        .map(([name]) => name);
    const acoustic = integer(average((o) => o.v) / norm);
    return { label, dim, norm, acoustic, components };
  });
  check(dim(rows, "acoustic") === 3);
  return {
    name,
    pg,
    order,
    ops,
    rotations,
    rows,
    hall,
    number,
    centering: ops.length / order,
  };
}

// Wyckoff coordinates are affine forms in x, y, z. Work symbolically to
// avoid choosing special values that could accidentally raise the symmetry.
function affine(token) {
  const match = /^(-?)(\d?)([xyz])(?:\+(\d+)\/(\d+))?$/.exec(token);
  if (!match) {
    const [a, b = 1] = token.split("/").map(Number);
    check(Number.isFinite(a / b));
    return [0, 0, 0, a / b];
  }
  const coeff = [0, 0, 0, match[4] ? Number(match[4]) / Number(match[5]) : 0];
  coeff[xyz.indexOf(match[3])] = (match[1] ? -1 : 1) * Number(match[2] || 1);
  return coeff;
}
function stabilizer(group, wp) {
  const forms = wp.coordinates.split(",").map(affine);
  const coeff = [0, 1, 2, 3].map((k) => forms.map((r) => r[k]));
  return group.ops.filter((op) =>
    coeff.every((v, k) =>
      apply(op.rotation, v).every((n, i) => {
        const diff = n - v[i];
        if (k !== 3) return diff === 0;
        const x = diff + op.translation[i];
        return Math.abs(x - Math.round(x)) < 1e-7;
      }),
    ),
  );
}

export function bySites(moyo, group, sites) {
  const table = moyo.wyckoff_positions(group.hall),
    cache = new Map();
  const orbits = sites.map((site) => {
    const wp = table.find((w) => w.letter === site.letter);
    check(
      wp && (!site.multiplicity || site.multiplicity === wp.multiplicity),
      "Unknown Wyckoff position " +
        (site.multiplicity || "") +
        site.letter +
        " for space group " +
        group.number +
        ". Check the standard setting.",
    );
    if (!cache.has(wp.letter)) {
      const fixed = stabilizer(group, wp);
      check(fixed.length * wp.multiplicity === group.ops.length);
      // Frobenius reciprocity for the induced site-vector representation.
      const counts = group.rows.map(({ label, norm }) =>
        integer(
          sum(fixed.map((op) => op.rot.v * op.rot.chars[label])) /
            (fixed.length * norm),
        ),
      );
      const atoms = integer(wp.multiplicity / group.centering);
      check(sum(counts.map((n, i) => n * group.rows[i].dim)) === 3 * atoms);
      cache.set(wp.letter, {
        counts,
        atoms,
        wp: wp.multiplicity + wp.letter,
        symmetry: wp.site_symmetry,
      });
    }
    return { ...cache.get(wp.letter), atom: site.atom };
  });
  const n = sum(orbits.map((o) => o.atoms));
  const rows = group.rows.map((r, i) => {
    const mechanical = sum(orbits.map((o) => o.counts[i]));
    const optical = integer(mechanical - r.acoustic);
    const active = channels.filter((c) => r.components[c].length);
    return {
      ...r,
      mechanical,
      optical,
      active,
      silent: active.length ? 0 : optical,
      ...Object.fromEntries(
        channels.map((c) => [c, active.includes(c) ? optical : 0]),
      ),
    };
  });
  check(
    dim(rows, "mechanical") === 3 * n && dim(rows, "optical") === 3 * n - 3,
  );
  return {
    number: group.number,
    name: group.name,
    pg: group.pg,
    rows,
    orbits,
    n,
  };
}

export function parseSites(text) {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  check(
    lines.length > 0 && lines.length <= 256,
    "Enter 1 to 256 distinct occupied sites.",
  );
  return lines.map((line) => {
    const parts = /^([A-Z][a-z]?)\s+(\d+)([a-zA-Z])$/.exec(line);
    check(parts, "Use one site per line, for example Al 12c.");
    return { atom: parts[1], multiplicity: Number(parts[2]), letter: parts[3] };
  });
}

export function analyzeSites(moyo, number, text) {
  check(
    Number.isInteger(number) && number >= 1 && number <= 230,
    "Choose a space group between 1 and 230.",
  );
  const sites = parseSites(text);
  const group = factorGroup(moyo, number);
  const table = moyo.wyckoff_positions(group.hall);
  for (const [i, site] of sites.entries()) {
    const wp = table.find((w) => w.letter === site.letter);
    check(
      wp && site.multiplicity > 0,
      "Invalid Wyckoff position in line " + (i + 1) + ".",
    );
    if (!/[xyz]/.test(wp.coordinates))
      check(
        !sites.slice(0, i).some((other) => other.letter === site.letter),
        "A fixed Wyckoff site can only be occupied once.",
      );
  }
  return bySites(moyo, group, sites);
}

export function corundum(moyo) {
  const a = 4.7597;
  const cell = {
    lattice: [
      [a, 0, 0],
      [-a / 2, rt * a, 0],
      [0, 0, 12.9935],
    ],
    types: [],
    pos: [],
  };
  const ops = moyo.operations_from_number(167, { type: "Standard" }, false);
  for (const [name, v] of [
    ["Al", [0, 0, 0.3523]],
    ["O", [0.3065, 0, 0.25]],
  ]) {
    for (const op of ops) {
      const p = apply(op.rotation, v).map(
        (n, i) => (((n + op.translation[i]) % 1) + 1) % 1,
      );
      if (
        !cell.pos.some((x) =>
          x.every((n, i) => Math.abs(n - p[i] - Math.round(n - p[i])) < 1e-6),
        )
      ) {
        cell.types.push(name);
        cell.pos.push(p);
      }
    }
  }
  return cell;
}

function modeOperators(group, data, cell) {
  // Restrict per-mode assignment to primitive inputs with a one-to-one
  // site map. Nonprimitive cells may have folded non-Gamma modes.
  if (data.operations.length !== group.order || cell.types.length > 256)
    return null;
  const frame = inverse(data.std_linear);
  const B = cell.lattice.flat();
  const tol = Math.max(5 * data.symprec, 1e-5);
  const operators = [];
  try {
    for (const op of data.operations) {
      const W = conjugate(frame, op.rotation).map(Math.round);
      const match = group.rotations.get(W.join());
      if (!match) return null;
      const perm = cell.pos.map((pos, i) => {
        const p = apply(op.rotation, pos).map((v, k) => v + op.translation[k]);
        let found = -1;
        for (let j = 0; j < cell.pos.length; j++) {
          if (cell.types[i] !== cell.types[j]) continue;
          const delta = p.map(
            (v, k) => v - cell.pos[j][k] - Math.round(v - cell.pos[j][k]),
          );
          if (Math.hypot(...apply(B, delta)) < tol) {
            if (found !== -1) return -1;
            found = j;
          }
        }
        return found;
      });
      if (perm.includes(-1) || new Set(perm).size !== cell.pos.length)
        return null;
      operators.push({
        perm,
        chars: match.chars,
        R: conjugate(B, op.rotation),
      });
    }
    return operators;
  } catch {
    return null;
  }
}
export function analyzeStructure(
  moyo,
  m,
  symprec = 0.001,
  withOperators = false,
) {
  check(
    m?.types?.length > 0 && m.types.length <= 2048,
    "A cell with 1 to 2,048 atoms is required.",
  );
  check(
    m.pos?.length === m.types.length && m.lattice?.flat().length === 9,
    "Incomplete crystal cell.",
  );
  const species = [...new Set(m.types)];
  const data = moyo.analyze_cell(
    JSON.stringify({
      lattice: { basis: m.lattice.flat() },
      positions: m.pos,
      numbers: m.types.map((name) => species.indexOf(name) + 1),
    }),
    symprec,
    "Standard",
  );
  const group = factorGroup(moyo, data.number, data.hall_number);
  const sites = Array.from(new Set(data.orbits)).map((index) => ({
    atom: m.types[index],
    letter: data.wyckoffs[index],
  }));
  const result = bySites(moyo, group, sites);
  check(
    result.n === data.prim_std_cell.positions.length,
    "Wyckoff counts differ from the primitive cell. Verify the symmetry tolerance.",
  );
  result.precision = data.symprec;
  if (withOperators && result.n === m.types.length)
    result.operators = modeOperators(group, data, m);
  return result;
}
export function classifyMode(result, u) {
  const { operators, rows, n } = result;
  if (!operators || !u || u.length !== 6 * n) return null;
  // Relative complex Cartesian displacements. Remove the uniform part
  // to project on the quotient by rigid translations, without atom masses.
  const centre = Array(6).fill(0);
  let norm = 0;
  for (let j = 0; j < u.length; j++) {
    centre[j % 6] += u[j] / n;
    norm += u[j] ** 2;
  }
  if (!(norm > 0) || !Number.isFinite(norm)) return { mixed: true };
  const v = Array.from(u, (x, j) => x - centre[j % 6]);
  const relative = sum(v.map((x) => x * x));
  if (relative < 1e-3 * norm) return { translation: true };
  // Real parts of <v|D(g)|v> for real characters. Complex conjugate
  // irrep pairs are combined, so the projector uses dim / character norm.
  const overlaps = operators.map(({ perm, R }) => {
    let s = 0;
    for (let i = 0; i < n; i++) {
      for (let k = 0; k <= 3; k += 3) {
        const start = 6 * i + k,
          w = apply(R, v.slice(start, start + 3)),
          target = 6 * perm[i] + k;
        s += w[0] * v[target] + w[1] * v[target + 1] + w[2] * v[target + 2];
      }
    }
    return s / relative;
  });
  const weights = rows
    .map((r) => ({
      label: r.label,
      value:
        (sum(operators.map((op, i) => op.chars[r.label] * overlaps[i])) *
          r.dim) /
        (operators.length * r.norm),
    }))
    .sort((a, b) => b.value - a.value);
  const best = weights[0];
  const match = rows.find((r) => r.label === best.label);
  if (
    !match?.optical ||
    best.value < 0.99 ||
    best.value > 1.001 ||
    Math.abs(sum(weights.map((w) => w.value)) - 1) > 0.001
  )
    return { mixed: true, weights };
  return {
    label: best.label,
    weight: Math.min(1, best.value),
    active: match.active,
  };
}
