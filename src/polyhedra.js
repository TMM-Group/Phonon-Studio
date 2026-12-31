import { acceptContact, bondTable, speciesWarning } from "./bonds.js";
import { cart, dot } from "./data.js";

// Construct shells once in the equilibrium basis. A shell vertex is an input
// site plus a lattice translation, including images outside the visible block.
export const polyLimit = 4000;
const sub = (a, b) => a.map((v, i) => v - b[i]);
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const length = (a) => Math.hypot(...a);

export function defaultCenter(m) {
  const set = new Set(m.types);
  // Offer a convenient starting species. The user can choose any species.
  const common =
    "Ti W Mo Ta Nb Zr Hf Si Al Ga Ge Fe Mn Co Ni Cr V B P In Zn Cu Mg".split(
      " ",
    );
  return common.find((t) => set.has(t)) || m.types[0];
}

// Project a supporting plane to its largest coordinate projection. The 2D
// hull eliminates interior sites and preserves only real edges of a facet.
function perimeter(points, ids, normal) {
  const abs = normal.map(Math.abs);
  const k = abs.indexOf(Math.max(...abs));
  const x = (k + 1) % 3,
    y = (k + 2) % 3;
  ids.sort(
    (i, j) => points[i][x] - points[j][x] || points[i][y] - points[j][y],
  );
  function chain(order) {
    const h = [];
    for (const i of order) {
      while (h.length > 1) {
        const a = points[h.at(-2)],
          b = points[h.at(-1)],
          c = points[i];
        const turn =
          (b[x] - a[x]) * (c[y] - a[y]) - (c[x] - a[x]) * (b[y] - a[y]);
        if (turn > 1e-9) break;
        h.pop();
      }
      h.push(i);
    }
    h.pop();
    return h;
  }
  const ring = chain(ids).concat(chain(ids.reverse()));
  return normal[k] > 0 ? ring : ring.reverse();
}

// Distances are in units of the nearest-neighbor distance. Enumerating
// support planes is inexpensive for small coordination shells (4–16 sites).
function hull(points) {
  const eps = 1e-6;
  const planes = new Set(),
    triangles = [],
    edges = new Map();
  for (let i = 0; i < points.length - 2; i++) {
    for (let j = i + 1; j < points.length - 1; j++) {
      const a = points[i],
        ab = sub(points[j], a);
      for (let k = j + 1; k < points.length; k++) {
        let n = cross(ab, sub(points[k], a));
        const norm = length(n);
        if (norm < eps) continue;
        n = n.map((v) => v / norm);
        const d = dot(a, n),
          plane = [];
        let side = 0,
          split = false;
        for (let q = 0; q < points.length; q++) {
          const signed = dot(n, points[q]) - d;
          if (Math.abs(signed) <= eps) plane.push(q);
          else if (!side) side = Math.sign(signed);
          else if (side * signed < 0) {
            split = true;
            break;
          }
        }
        if (split) continue;
        // Reject coplanar neighbors and shells that do not enclose the center.
        if (!side || d * side >= -eps) return [];
        const key = plane.join();
        if (planes.has(key)) continue;
        planes.add(key);
        const ring = perimeter(
          points,
          plane,
          n.map((v) => -side * v),
        );
        for (let q = 0; q < ring.length; q++) {
          const a = ring[q],
            b = ring[(q + 1) % ring.length];
          const edge = Math.min(a, b) * points.length + Math.max(a, b);
          edges.set(edge, (edges.get(edge) || 0) + 1);
        }
        for (let q = 1; q < ring.length - 1; q++) {
          // Bit i marks a visible edge opposite vertex i. Hide fan diagonals.
          const mask = 1 | (q + 2 === ring.length ? 2 : 0) | (q === 1 ? 4 : 0);
          triangles.push([ring[0], ring[q], ring[q + 1], mask]);
        }
      }
    }
  }
  return [...edges.values()].every((n) => n === 2) ? triangles : [];
}

function shell(m, site, ratio, dual, budget) {
  const lattice = m.lattice;
  const offsets = m.pos.map((v) => sub(v, m.pos[site]));
  // Rounding gives an *upper bound*, not a minimum-image convention. Use
  // reciprocal plane spacings below to enumerate all possible closer images.
  let nearest = Math.min(...lattice.map(length));
  for (const d of offsets) {
    const r = length(
      cart(
        d.map((v) => v - Math.round(v)),
        lattice,
      ),
    );
    if (r > 1e-5 && r < nearest) nearest = r;
  }
  if (nearest <= 1e-5) return null;
  const radius = nearest * ratio + 1e-5;
  const candidates = [];
  for (let j = 0; j < offsets.length; j++) {
    const d = offsets[j];
    const lo = d.map((v, k) => Math.ceil(-v - dual[k] * radius));
    const hi = d.map((v, k) => Math.floor(-v + dual[k] * radius));
    budget.remaining -= lo.reduce((v, a, k) => v * (hi[k] - a + 1), 1);
    if (
      budget.remaining < 0 ||
      [...lo, ...hi].some((v) => !Number.isSafeInteger(v))
    )
      return null;
    for (let a = lo[0]; a <= hi[0]; a++) {
      for (let b = lo[1]; b <= hi[1]; b++) {
        for (let c = lo[2]; c <= hi[2]; c++) {
          const delta = cart([d[0] + a, d[1] + b, d[2] + c], lattice);
          const r = length(delta);
          if (r < 1e-5 || r > nearest * ratio + 1e-5) continue;
          nearest = Math.min(nearest, r);
          candidates.push({ site: j, shift: [a, b, c], delta, r });
          if (candidates.length > 1024) return null;
        }
      }
    }
  }
  const neighbors = candidates.filter((v) => v.r <= nearest * ratio + 1e-5);
  if (neighbors.length < 4 || neighbors.length > 16) return false;
  const triangles = hull(
    neighbors.map(({ delta }) => delta.map((v) => v / nearest)),
  );
  return triangles.length ? { neighbors, triangles } : false;
}

export function withPolyhedra(g, m, selected, ratio = 1.18, overrides = {}) {
  const center = m.types.includes(selected) ? selected : defaultCenter(m);
  const unavailable = (warning) => ({
    ...g,
    poly: { center, count: 0, warning },
  });
  if (g.n > polyLimit)
    return unavailable(
      "Polyhedra support up to 4,000 displayed atoms. Reduce repeats.",
    );
  const sites = m.types.flatMap((t, i) => (t === center ? [i] : []));
  const budget = { remaining: 500000 - sites.length * g.sites };
  const heavy = "Shell search limit reached. Try a smaller input cell.";
  if (budget.remaining < 0) return unavailable(heavy);
  const l = m.lattice;
  const volume = Math.abs(dot(l[0], cross(l[1], l[2])));
  if (!(volume > 1e-8)) return unavailable("The lattice is singular.");
  const dual = l.map(
    (_, i) => length(cross(l[(i + 1) % 3], l[(i + 2) % 3])) / volume,
  );
  const shells = [];
  for (const i of sites) {
    const s = shell(m, i, Math.max(1, Math.min(1.5, ratio)), dual, budget);
    if (s === null) return unavailable(heavy);
    if (s)
      shells.push({
        ...s,
        origin: i,
        vertices: new Set(s.triangles.flatMap((f) => f.slice(0, 3))),
      });
  }
  if (!shells.length)
    return unavailable(
      "No closed shell of 4–16 neighbors. Change the center or shell range.",
    );
  const shellMap = new Map(shells.map((s) => [s.origin, s]));
  const count = g.explicit
    ? Array.from({ length: g.n }, (_, i) =>
        shellMap.has(g.explicit[i * 4 + 3]),
      ).filter(Boolean).length
    : (shells.length * g.n) / g.sites;
  if (!count) return unavailable("No selected centers in the display range.");
  if (count > 2000) return unavailable("Over 2,000 polyhedra. Reduce repeats.");
  const table = bondTable(m.types, g.types, 1, overrides, true);
  if (!table) return unavailable(speciesWarning);
  const { matrix, siteTypes, pairs } = table;
  const images = new Map(),
    shifts = [],
    extra = [],
    faces = [],
    sticks = [],
    drawn = new Set();
  const [nx, ny, nz] = g.reps;
  const core = new Map();
  if (g.explicit)
    for (let i = 0; i < g.n; i++) {
      const [a, b, c, site] = g.explicit.subarray(i * 4, i * 4 + 4);
      core.set([site, a, b, c].join(), i);
    }
  function imageIndex(site, a, b, c) {
    const key = [site, a, b, c].join();
    if (core.has(key)) return core.get(key);
    if (!g.explicit && a >= 0 && b >= 0 && c >= 0 && a < nx && b < ny && c < nz)
      return site + g.sites * ((a * ny + b) * nz + c);
    if (images.has(key)) return images.get(key);
    const index = g.n + images.size;
    images.set(key, index);
    const pos = cart(
      m.pos[site].map((x, k) => x + [a, b, c][k]),
      l,
    );
    for (let i = 0; i < 3; i++) extra.push(pos[i] - g.center[i]);
    extra.push(g.radii[site] * 0.78, ...g.paletteRGB[site]);
    shifts.push(a, b, c, site);
    return index;
  }
  for (let source = 0; source < g.n; source++) {
    const origin = g.explicit ? g.explicit[4 * source + 3] : source % g.sites;
    const shell = shellMap.get(origin);
    if (!shell) continue;
    const translation = g.explicit
      ? g.explicit.subarray(4 * source, 4 * source + 3)
      : g.cells.subarray(
          3 * Math.floor(source / g.sites),
          3 * Math.floor(source / g.sites) + 3,
        );
    const { neighbors, triangles, vertices } = shell;
    {
      const ids = [];
      for (const vertex of vertices) {
        const { site, shift } = neighbors[vertex];
        const id = imageIndex(
          site,
          translation[0] + shift[0],
          translation[1] + shift[1],
          translation[2] + shift[2],
        );
        ids[vertex] = id;
        // A center may itself be a neighbor of another center.
        const key = [Math.min(source, id), Math.max(source, id)].join();
        if (!drawn.has(key)) {
          drawn.add(key);
          // Only filter the spokes. A hidden bond must not open a face or
          // change the coordination hull, even for periodic image vertices.
          const row = matrix[siteTypes[origin]][siteTypes[site]];
          if (acceptContact(row, neighbors[vertex].r ** 2))
            sticks.push(source, id);
        }
      }
      for (const [a, b, c, mask] of triangles)
        faces.push(ids[a], ids[b], ids[c], mask);
    }
  }
  const atoms = new Float32Array(g.atoms.length + extra.length);
  atoms.set(g.atoms);
  atoms.set(extra, g.atoms.length);

  return {
    ...g,
    poly: {
      center,
      count,
      warning:
        sites.length === shells.length
          ? ""
          : "Only closed shells of 4–16 neighbors are shown.",
      tint: g.paletteRGB[sites[0]],
      fit: {
        atoms,
        n: g.n + images.size,
        edges: g.edges,
        bonds: Uint32Array.from(sticks),
        pairs,
      },
      shifts: Float32Array.from(shifts),
      faces: Float32Array.from(faces),
    },
  };
}

// Canvas fallback for periodic vertices. The WebGL path uses the same signed
// translations in the vertex shader and keeps the small input-cell texture.
export function imageModes(g, basisModes, mode) {
  if (!g.poly?.fit) return basisModes;
  const u = new Float32Array(g.poly.fit.n * 6);
  u.set(basisModes);
  if (!mode) return u;
  const v = mode.vector,
    q = mode.q,
    t = g.poly.shifts;
  for (let i = 0, k = g.n * 6; i < t.length; i += 4, k += 6) {
    const theta =
      2 * Math.PI * (t[i] * q[0] + t[i + 1] * q[1] + t[i + 2] * q[2]);
    const c = Math.cos(theta),
      s = Math.sin(theta),
      site = t[i + 3] * 6;
    for (let j = 0; j < 3; j++) {
      u[k + j] = c * v[site + j] - s * v[site + j + 3];
      u[k + j + 3] = s * v[site + j] + c * v[site + j + 3];
    }
  }
  return u;
}
