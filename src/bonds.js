// Display radii in Å, corresponding to Cordero et al. (2008),
// https://doi.org/10.1039/B801115J. Unlisted species use an estimate.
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
export const bondRadius = (symbol) => radii[symbol] ?? 1.35;
export const bondLimit = 24000;
export const defaultCutoff = 1.15;
const nearestLimit = 5;
const tolerance = 1e-8; // Å, for floating-point noise at inclusive endpoints
const keyFor = (a, b) => (a < b ? a + "-" + b : b + "-" + a);

// Build an unordered pair lookup once per equilibrium geometry. Rows also
// include pairs with no current matches, so a longer cutoff can add contacts.
export function bondTable(sites, types, scale, overrides = {}, shell = false) {
  if (types.length > 128) return null;
  const indices = new Map(types.map((symbol, i) => [symbol, i]));
  const siteTypes = sites.map((t) => indices.get(t));
  const pairs = [];
  const matrix = types.map(() => []);
  let reach = nearestLimit;
  function add(a, b) {
    const left = types[a],
      right = types[b],
      key = keyFor(left, right);
    const rule = overrides[key] ?? {};
    const autoMax = shell
      ? Infinity
      : +((bondRadius(left) + bondRadius(right)) * scale).toFixed(6);
    const min = rule.min ?? (shell ? 0 : 0.1);
    const max = rule.max ?? autoMax;
    const enabled = rule.enabled !== false;
    const row = {
      left,
      right,
      key,
      enabled,
      min,
      max,
      autoMax,
      count: 0,
      nearest: Infinity,
      low2: Math.max(0, min - tolerance) ** 2,
      high2: (max + tolerance) ** 2,
    };
    if (enabled) reach = Math.max(reach, max);
    pairs.push(row);
    matrix[a][b] = matrix[b][a] = row;
  }
  for (let a = 0; a < types.length; a++)
    for (let b = a + 1; b < types.length; b++) add(a, b);
  for (let a = 0; a < types.length; a++) add(a, a);
  return { pairs, matrix, siteTypes, reach };
}

export function acceptContact(row, d2) {
  if (d2 <= tolerance * tolerance) return false;
  if (d2 <= (nearestLimit + tolerance) ** 2 && d2 < row.nearest ** 2)
    row.nearest = Math.sqrt(d2);
  if (!row.enabled || d2 < row.low2 || d2 > row.high2) return false;
  row.count++;
  return true;
}

export const speciesWarning = "More than 128 element types. Bonds hidden.";
const denseWarning =
  "Too many contacts. Reduce the maximum distance or supercell size.";

// Only join atoms actually drawn in the ordinary view. A spatial hash with
// bins at least as wide as the longest enabled range captures manual additions
// beyond the automatic cutoff. Never publish a partially searched structure.
export function findBonds(positions, sites, types, scale, overrides) {
  const table = bondTable(sites, types, scale, overrides);
  if (!table) return { bonds: new Uint32Array(0), bondWarning: speciesWarning };
  const { pairs, matrix, siteTypes, reach } = table;
  const n = positions.length / 3;
  const bins = new Map(),
    next = new Int32Array(n);
  const width = reach + tolerance;
  // Numeric keys keep normal supercells fast. Do not wrap coordinates
  // into the displayed cell or generate bonds to invisible image atoms.
  const keyForBin = (a, b, c) =>
    Math.max(Math.abs(a), Math.abs(b), Math.abs(c)) < 32768
      ? (a * 65536 + b) * 65536 + c
      : a + "," + b + "," + c;
  const bonds = [];
  let budget = 12000000;
  for (let i = 0; i < n; i++) {
    const x = positions[3 * i],
      y = positions[3 * i + 1],
      z = positions[3 * i + 2];
    const a = Math.floor(x / width),
      b = Math.floor(y / width),
      c = Math.floor(z / width);
    const rows = matrix[siteTypes[i % sites.length]];
    for (let u = -1; u <= 1; u++)
      for (let v = -1; v <= 1; v++)
        for (let w = -1; w <= 1; w++) {
          const key = keyForBin(a + u, b + v, c + w);
          for (let j = bins.get(key) ?? -1; j >= 0; j = next[j]) {
            if (--budget < 0 || bonds.length >= 600000) {
              for (const row of pairs) {
                row.count = 0;
                row.nearest = Infinity;
              }
              return {
                bonds: new Uint32Array(0),
                pairs,
                bondWarning: denseWarning,
              };
            }
            const row = rows[siteTypes[j % sites.length]];
            const d2 =
              (x - positions[3 * j]) ** 2 +
              (y - positions[3 * j + 1]) ** 2 +
              (z - positions[3 * j + 2]) ** 2;
            if (acceptContact(row, d2)) bonds.push(i, j);
          }
        }
    const key = keyForBin(a, b, c);
    next[i] = bins.get(key) ?? -1;
    bins.set(key, i);
  }
  return { bonds: Uint32Array.from(bonds), pairs };
}
