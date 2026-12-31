import { load, JSON_SCHEMA } from "js-yaml";
import { gunzipSync } from "fflate";
import { solveHermitianEigenSystem } from "./vendor/dynamicalmatrix.js";

export const CM = 33.3564095198152;
export const units = { THz: 1, "cm⁻¹": CM, meV: 4.135667696 };
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cart = (s, a) =>
  [0, 1, 2].map((j) => s[0] * a[0][j] + s[1] * a[1][j] + s[2] * a[2][j]);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const norm = (a) => Math.hypot(...a);
const cross = (a, b) =>
  a.map(
    (_, i) => a[(i + 1) % 3] * b[(i + 2) % 3] - b[(i + 1) % 3] * a[(i + 2) % 3],
  );
const triplet = (x) =>
  Array.isArray(x) && x.length === 3 && x.every(Number.isFinite);
function check(
  ok,
  reason = "Invalid phonon dataset. Check the selected file and its units.",
) {
  if (!ok) throw new Error(reason);
}
export function niceLabel(x) {
  return String(x || "")
    .replace(/[$\\{}]|mathrm/g, "")
    .replace(/gamma/gi, "Γ")
    .replace(/sigma/gi, "Σ")
    .replace(/delta/gi, "Δ")
    .replace(/lambda/gi, "Λ")
    .replace(/_([0-9])/g, (_, n) => "₀₁₂₃₄₅₆₇₈₉"[n]);
}
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
function formula(types) {
  const n = new Map();
  for (const t of types) n.set(t, 1 + (n.get(t) || 0));
  const f = [...n.values()].reduce(gcd, 0);
  return [...n].map(([t, k]) => t + (k / f === 1 ? "" : k / f)).join("");
}
export function decode(bytes) {
  if (bytes[0] === 31 && bytes[1] === 139) bytes = gunzipSync(bytes);
  return new TextDecoder().decode(bytes);
}
function complex(v) {
  if (Array.isArray(v)) return v;
  if (typeof v === "number") return [v, 0];
  const s = v.trim().replace(/[()]/g, "");
  if (!s.endsWith("j")) return [Number(s), 0];
  const z = s.slice(0, -1),
    i = z.search(/(?<![eE])[+-](?=[\d.])/g);
  const j = i > 0 ? i : z.slice(1).search(/(?<![eE])[+-](?=[\d.])/) + 1;
  return j ? [Number(z.slice(0, j)), Number(z.slice(j))] : [0, Number(z)];
}
// Store the relative, complex displacement per primitive atom. The renderer applies q·R.
export function packed(values, meta, q, masses = null) {
  const u = new Float32Array(meta.types.length * 6);
  let max = 0;
  for (let a = 0; a < meta.types.length; a++) {
    const phase = masses ? 2 * Math.PI * dot(q, meta.pos[a]) : 0;
    const scale = masses ? 1 / Math.sqrt(masses[a]) : 1;
    const c = scale * Math.cos(phase),
      s = scale * Math.sin(phase);
    let n = 0;
    for (let j = 0; j < 3; j++) {
      const [x, y] = complex(values[a][j]),
        k = a * 6 + j;
      u[k] = x * c - y * s;
      u[k + 3] = x * s + y * c;
      n += u[k] ** 2 + u[k + 3] ** 2;
    }
    max = Math.max(max, n);
  }
  check(
    Number.isFinite(max),
    "Invalid eigenvector components or atomic masses.",
  );
  if (max > 0) {
    const f = 1 / Math.sqrt(max);
    for (let i = 0; i < u.length; i++) u[i] *= f;
  }
  return u;
}
function finish(m) {
  const n = m.types.length;
  check(
    m.q?.length &&
      m.q.every(triplet) &&
      m.nb > 0 &&
      m.freq?.length === m.nb * m.q.length &&
      m.freq.every(Number.isFinite),
    "Inconsistent branch or q-point count, or invalid frequency.",
  );
  check(
    !n ||
      (m.pos?.length === n &&
        m.pos.every(triplet) &&
        m.lattice?.length === 3 &&
        m.lattice.every(triplet) &&
        m.types.every((t) => typeof t === "string")),
    "Missing or malformed crystal coordinates.",
  );
  if (!m.seg?.length) m.seg = [[0, m.q.length]];
  check(
    m.seg.every(
      ([start, end], i) =>
        Number.isInteger(start) &&
        Number.isInteger(end) &&
        start === (i ? m.seg[i - 1][1] : 0) &&
        end > start &&
        end <= m.q.length,
    ) && m.seg.at(-1)[1] === m.q.length,
    "Invalid path boundaries.",
  );
  if (!m.x) {
    const A = m.lattice,
      V = dot(A[0], cross(A[1], A[2]));
    check(Math.abs(V) > 1e-9, "Singular unit cell.");
    const B = A.map((_, i) =>
      cross(A[(i + 1) % 3], A[(i + 2) % 3]).map((d) => d / V),
    );
    m.x = [];
    let d = 0;
    for (const [start, end] of m.seg)
      for (let i = start; i < end; i++) {
        if (i > start) d += norm(cart(sub(m.q[i], m.q[i - 1]), B));
        m.x.push(d);
      }
  }
  check(
    m.x.length === m.q.length &&
      m.x.every((x, i) => Number.isFinite(x) && (!i || x >= m.x[i - 1] - 1e-7)),
    "Invalid distance along path.",
  );
  if (m.q.length > 1) check(m.x.at(-1) > m.x[0], "The path has zero length.");
  m.labels = (m.labels || [])
    .map(([i, l]) => [+i, niceLabel(l)])
    .filter(([i, l]) => l && i >= 0 && i < m.q.length);
  m.formula = m.formula || formula(m.types) || "Bands";
  return m;
}
function mp(j) {
  const { structure, frequencies: f, eigendisplacements: v } = j;
  const q = j.qpoints;
  const labels = [],
    seg = [];
  let start = 0;
  q.forEach((p, i) => {
    const label = Object.entries(j.labels_dict || {}).find(
      ([, x]) => norm(sub(p, x)) < 1e-5,
    )?.[0];
    if (label) {
      if (i > 0 && labels.at(-1)?.[0] === i - 1 && i > start) {
        seg.push([start, i]);
        start = i;
      }
      labels.push([i, label]);
    }
  });
  seg.push([start, q.length]);
  const m = {
    q,
    labels,
    seg,
    types: structure.sites.map((s) => s.species?.[0]?.element || s.label),
    pos: structure.sites.map((s) => s.abc),
    lattice: structure.lattice.matrix,
    nb: f.length,
    nac: j.has_nac,
    freq: Float64Array.from(
      { length: q.length * f.length },
      (_, i) => f[i % f.length][Math.floor(i / f.length)],
    ),
    vectors: !!(v?.length || v?.real?.length),
  };
  finish(m);
  // Convert Python complex strings once and release the nested JSON graph.
  let buf;
  if (m.vectors) {
    const stride = m.types.length * 6;
    buf = new Float32Array(stride * m.freq.length);
    for (let i = 0; i < q.length; i++)
      for (let b = 0; b < m.nb; b++) {
        const a = v.real
          ? v.real[b][i].map((r, k) => r.map((t, d) => [t, v.imag[b][i][k][d]]))
          : v[b][i];
        buf.set(packed(a, m, q[i]), (i * m.nb + b) * stride);
      }
  }
  return fromBuffer(m, buf);
}
function fromBuffer(m, buf) {
  const stride = m.types.length * 6;
  return {
    m,
    get: (i, b) => {
      const off = (i * m.nb + b) * stride;
      return buf?.slice(off, off + stride);
    },
  };
}
export async function parseJson(
  j,
  strain,
  progress = () => {},
  phasedMasses = null,
) {
  if (j.expandedBands) {
    const { q, segments, labels, frequencyTHz, x } = j.expandedBands;
    const { types, pos, lattice } = j.cell;
    const nb = types.length * 3;
    check(
      Array.isArray(frequencyTHz) &&
        frequencyTHz.length === q.length &&
        frequencyTHz.every((r) => r.length === nb),
      "Invalid expanded band dimensions.",
    );
    let start = 0;
    const seg = segments.map((n) => {
      const end = start + n;
      const pair = [start, end];
      start = end;
      return pair;
    });
    return fromBuffer(
      finish({
        q,
        seg,
        labels: labels?.length
          ? labels
          : seg.flatMap(([a, b]) =>
              [a, b - 1].map((i) => [
                i,
                q[i].every((v) => Math.abs(v - Math.round(v)) < 1e-7)
                  ? "Γ"
                  : "(" + q[i].map((v) => Number(v.toFixed(3))).join(",") + ")",
              ]),
            ),
        types,
        pos,
        lattice,
        nb,
        x,
        freq: Float64Array.from(frequencyTHz.flat()),
        vectors: false,
      }),
      null,
    );
  }
  if (j.archiveBands) {
    const { x, frequencies, labels } = j.archiveBands;
    const nb = frequencies[0].length;
    check(
      frequencies.length === x.length &&
        frequencies.every((row) => row.length === nb),
    );
    const seg = [];
    let a = 0;
    for (let i = 1; i < x.length; i++) {
      if (x[i] === x[i - 1]) {
        seg.push([a, i]);
        a = i;
      }
    }
    seg.push([a, x.length]);
    const m = finish({
      types: j.cell?.types ?? [],
      pos: j.cell?.pos ?? [],
      lattice: j.cell?.lattice,
      nb,
      x,
      q: x.map(() => [0, 0, 0]),
      seg,
      labels,
      pathOnly: true,
      freq: Float64Array.from(frequencies.flat(), (v) => v / CM),
      vectors: false,
    });
    return fromBuffer(m, null);
  }
  if (j.frequencies && j.structure) return mp(j);
  check(
    j.qpoints && j.atom_types,
    "Use Phononwebsite or Materials Project phonon JSON.",
  );
  const p = j.dynamical_matrix;
  const m = {
    types: j.atom_types,
    pos: j.atom_pos_red,
    lattice: j.lattice,
    q: j.qpoints,
    seg: j.line_breaks,
    labels: j.highsym_qpts,
    nb: j.eigenvalues?.[0]?.length || j.atom_types.length * 3,
    x: j.distances,
    nac: !!p?.nac,
    vectors: !!(p || j.vectors?.length),
  };
  if (!m.seg && m.x) {
    let a = 0;
    m.seg = [];
    m.x.forEach((v, i) => {
      if (i && v === m.x[i - 1]) {
        m.seg.push([a, i]);
        a = i;
      }
    });
    m.seg.push([a, m.x.length]);
  }
  if (j.samples) {
    const idx = j.strains.indexOf(strain);
    check(
      idx >= 0 && j.samples[idx] && p,
      "Select a computed strain between −3% and +3%.",
    );
    p.force_constants_compact = j.samples[idx];
    m.lattice = m.lattice.map((row) => row.map((v) => v * (1 + strain / 100)));
    m.model = j.model;
    m.strain = strain;
  }
  if (j.coeff) {
    check(
      Number.isFinite(strain) && Math.abs(strain) <= 3,
      "Strain must be within ±3%.",
    );
    const c = j.coeff;
    p.force_constants_compact = c[0].map((a, i) =>
      a.map((r, k) =>
        r.map((t, l) =>
          t.map((_, d) =>
            c.reduceRight((sum, w) => sum * strain + w[i][k][l][d], 0),
          ),
        ),
      ),
    );
    m.lattice = m.lattice.map((r) => r.map((x) => x * (1 + strain / 100)));
    m.mae = j.mae;
    m.maxError = j.max_error;
  }
  if (p) {
    m.freq = new Float64Array(m.q.length * m.nb);
    finish(m);
    const solve = async (i) => {
      let dir = null;
      if (norm(m.q[i]) < 1e-8) {
        const [a, b] = m.seg.find(([s, e]) => s <= i && i < e);
        dir = sub(m.q[a], m.q[b - 1]);
        if (norm(dir) < 1e-8) dir = null;
      }
      return solveHermitianEigenSystem(p, m.q[i], dir);
    };
    for (let i = 0; i < m.q.length; i++) {
      const r = await solve(i);
      m.freq.set(
        r.eigenvaluesCm1.map((x) => x / 33.35641),
        i * m.nb,
      );
      if (!(i % 8)) progress(i / m.q.length);
    }
    // Only cache the current q, even when the path is long.
    let last = -1,
      sys;
    return {
      m,
      get: async (i, b) => {
        if (i !== last) {
          sys = await solve(i);
          last = i;
        }
        const u = sys.eigenvectors[b];
        return packed(
          m.types.map((_, a) => u.slice(a * 3, a * 3 + 3)),
          m,
          m.q[i],
          p.masses,
        );
      },
    };
  }
  check(j.eigenvalues, "This JSON has no dispersion.");
  m.freq = Float64Array.from(j.eigenvalues.flat(), (v) => v / CM);
  finish(m);
  const stride = m.types.length * 6;
  let buf;
  if (m.vectors) {
    check(
      j.vectors.length === m.q.length &&
        j.vectors.every((r) => r.length === m.nb),
      "Invalid mode array shape.",
    );
    // Some explicit vectors already carry exp(i q·r) but are mass weighted.
    // Only apply this conversion for sources with a known convention.
    if (phasedMasses)
      check(
        phasedMasses.length === m.types.length &&
          phasedMasses.every((x) => Number.isFinite(x) && x > 0),
      );
    m.explicitVectors = !phasedMasses;
    buf = new Float32Array(stride * m.freq.length);
    j.vectors.forEach((r, i) =>
      r.forEach((v, b) =>
        buf.set(packed(v, m, [0, 0, 0], phasedMasses), (i * m.nb + b) * stride),
      ),
    );
  }
  return fromBuffer(m, buf);
}
export function frequencyCSV(m) {
  const header = ["distance"];
  for (let b = 1; b <= m.nb; b++) header.push("band_" + b + "_THz");
  // Keep the original distance and THz column positions. A final segment
  // column preserves discontinuities even if two paths share a distance.
  header.push("segment");
  const rows = [header.join(",")];
  for (const [j, [start, end]] of m.seg.entries()) {
    for (let i = start; i < end; i++) {
      const values = m.freq.subarray(i * m.nb, (i + 1) * m.nb);
      rows.push(m.x[i] + "," + values.join(",") + "," + (j + 1));
    }
  }
  return rows.join("\n");
}
export function table(text, name) {
  const lines = text
    .trim()
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !/^[#!]/.test(l));
  const csv = /csv$/i.test(name);
  const header =
    csv && lines[0]?.split(/[\s,]+/).some(isNaN) ? lines.shift() : "";
  const segmented = /[\s,]segment$/i.test(header);
  const rows = lines.map((l) => l.split(/[\s,]+/).map(Number));
  const nb = rows[0]?.length - (segmented ? 2 : 1);
  check(
    nb > 0 &&
      (!segmented || header.split(/[\s,]+/).length === rows[0].length) &&
      rows.every(
        (r) => r.length === rows[0].length && r.every(Number.isFinite),
      ),
    "Expected distance and one column per mode.",
  );
  const seg = [];
  let start = 0;
  for (let i = 0; i < rows.length; i++) {
    if (segmented)
      check(
        Number.isSafeInteger(rows[i].at(-1)),
        "Expected an integer segment index.",
      );
    // Older exports omit the segment. Repeated distances indicate separate
    // samples at a path junction and must not create a vertical line.
    if (
      i &&
      (segmented
        ? rows[i].at(-1) !== rows[i - 1].at(-1)
        : rows[i][0] === rows[i - 1][0])
    ) {
      seg.push([start, i]);
      start = i;
    }
  }
  seg.push([start, rows.length]);
  const factor = /\.gp$/i.test(name) ? 1 / CM : 1;
  const freq = new Float64Array(rows.length * nb);
  for (let i = 0; i < rows.length; i++)
    for (let b = 0; b < nb; b++) freq[i * nb + b] = rows[i][b + 1] * factor;
  return {
    m: finish({
      q: rows.map(() => [0, 0, 0]),
      x: rows.map((r) => r[0]),
      freq,
      seg,
      nb,
      types: [],
      vectors: false,
      pathOnly: true,
    }),
  };
}
const yaml = (s) => load(s, { schema: JSON_SCHEMA, maxAliases: 0 });
// Index canonical Phonopy output by byte offset. File.slice loads only the selected
// eigenvector on demand, without building a YAML tree of the whole input.
export async function phonopy(file, progress = () => {}) {
  let head = "",
    tail = "",
    offset = 0,
    index = 0;
  const q = [],
    x = [],
    frequencies = [],
    offsets = [],
    labels = [];
  const decoder = new TextDecoder(),
    encoder = new TextEncoder();
  const readLine = (line, at) => {
    const trim = line.trimStart();
    if (trim.startsWith("- q-position:")) {
      q.push(yaml(trim.slice(13).split("#")[0].trim()));
    } else if (!q.length) {
      head += line;
      check(head.length < 8e6, "Expected a Phonopy band.yaml file.");
    } else if (trim.startsWith("distance:")) x.push(parseFloat(trim.slice(9)));
    else if (trim.startsWith("label:"))
      labels.push([q.length - 1, yaml(trim.slice(6).trim())]);
    else if (trim.startsWith("frequency:") || trim.startsWith("- frequency:"))
      frequencies.push(parseFloat(trim.split(":")[1]));
    else if (trim.startsWith("eigenvector:")) offsets.push(at);
  };
  const reader = file.stream().getReader();
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) break;
    let part = tail + decoder.decode(chunk.value, { stream: true }),
      start = 0,
      end;
    while ((end = part.indexOf("\n", start)) >= 0) {
      const line = part.slice(start, end + 1);
      readLine(line, offset);
      offset += /[^\x00-\x7f]/.test(line)
        ? encoder.encode(line).length
        : line.length;
      start = end + 1;
    }
    tail = part.slice(start);
    check(tail.length < 4e6, "Unexpected YAML line length.");
    if (!(index++ % 8)) progress(offset / file.size);
  }
  if (tail) readLine(tail, offset);
  const h = yaml(head),
    points = h?.points || h?.atoms;
  check(
    q.length && h.nqpoint === q.length && points?.length && h.lattice,
    "Use a modern Phonopy band.yaml containing points and lattice.",
  );
  const seg = [];
  let a = 0;
  for (const [i, n] of (h.segment_nqpoint || []).entries()) {
    seg.push([a, a + n]);
    if (h.labels?.[i])
      labels.push([a, h.labels[i][0]], [a + n - 1, h.labels[i][1]]);
    a += n;
  }
  const m = {
    types: points.map((p) => p.symbol),
    pos: points.map((p) => p.coordinates || p.position),
    lattice: h.lattice,
    q,
    seg,
    labels,
    x: x.length ? x : undefined,
    nb: 3 * points.length,
    freq: Float64Array.from(frequencies),
    vectors: offsets.length > 0,
  };
  check(
    !offsets.length || offsets.length === m.freq.length,
    "Some eigenvectors are missing.",
  );
  finish(m);
  const masses = points.map((p) => p.mass);
  if (m.vectors)
    check(
      masses.every((v) => v > 0),
      "Phonopy eigenvectors require atomic masses.",
    );
  return {
    m,
    get: async (i, b) => {
      const k = i * m.nb + b;
      const block = await file
        .slice(offsets[k], offsets[k + 1] ?? file.size)
        .text();
      const values = Array.from(
        block.matchAll(/-\s*\[\s*([-+\deE.]+)\s*,\s*([-+\deE.]+)\s*\]/g),
        (r) => [+r[1], +r[2]],
      );
      check(values.length >= m.nb, "Invalid Phonopy eigenvector.");
      return packed(
        points.map((_, a) => values.slice(a * 3, a * 3 + 3)),
        m,
        q[i],
        masses,
      );
    },
  };
}
// Read the first harmonic JSON from a single-material Phonix tarball in memory.
// Stop at the member boundary. No paths are extracted to the file system.
export async function archive(file) {
  const stream = file.stream().pipeThrough(new DecompressionStream("gzip"));
  const reader = stream.getReader(),
    decoder = new TextDecoder();
  let buf = new Uint8Array(),
    offset = 0;
  async function read(n, copy = true) {
    const dest = copy ? new Uint8Array(n) : null;
    let pos = 0;
    while (pos < n) {
      if (offset === buf.length) {
        const { done, value } = await reader.read();
        check(!done, "Incomplete material archive.");
        buf = value;
        offset = 0;
      }
      const size = Math.min(n - pos, buf.length - offset);
      if (copy) dest.set(buf.subarray(offset, offset + size), pos);
      offset += size;
      pos += size;
    }
    return dest;
  }
  try {
    for (;;) {
      const h = await read(512);
      const name = decoder.decode(h.subarray(0, 100)).split("\0")[0];
      check(
        name,
        "Archive has no harmonic JSON. Select harmonic/*.json directly.",
      );
      const size = parseInt(decoder.decode(h.subarray(124, 136)), 8);
      check(Number.isSafeInteger(size) && size >= 0, "Unsupported tar header.");
      if (/(^|\/)harmonic\/[^/]+\.json$/i.test(name)) {
        check(
          size <= 200e6,
          "Select a smaller JSON or use a Phonopy YAML file.",
        );
        return JSON.parse(decoder.decode(await read(size)));
      }
      await read(Math.ceil(size / 512) * 512, false);
    }
  } finally {
    await reader.cancel();
  }
}
