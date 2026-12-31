// Setyawan & Curtarolo, Comput. Mater. Sci. 49 (2010) 299, Appendix A
// https://doi.org/10.1016/j.commatsci.2010.05.010
// Match *entire* paths in the fractional basis used by the MP band file.
// Some published YAMLs omit the names and use a different basis from the
// cell shown in the viewer. Do not assign X, M, ... to isolated triples.
// For variable coordinates, read the parameter from one endpoint and
// verify its required occurrences across the whole path, including breaks.
const x = [0.5, 0, 0],
  y = [0, 0.5, 0],
  z = [0, 0, 0.5],
  xy = [0.5, 0.5, 0],
  yz = [0, 0.5, 0.5],
  xz = [0.5, 0, 0.5],
  xyz = [0.5, 0.5, 0.5],
  quarter = [0.25, 0.25, 0.25];
const orcf = ({ X: [, h], A: [, , t] }) => ({
  Y: xz,
  T: [1, 0.5, 0.5],
  Z: xy,
  X: [0, h, h],
  "X₁": [1, 1 - h, 1 - h],
  A: [0.5, 0.5 + t, t],
  "A₁": [0.5, 0.5 - t, 1 - t],
  L: xyz,
});
const mclc12 = ({ F: [a, , b], I: [c], X: [d] = [] }) => ({
  Y: xy,
  F: [a, a, b],
  L: xyz,
  I: [c, 1 - c, 0.5],
  "I₁": [1 - c, c - 1, 0.5],
  Z: z,
  "F₁": [1 - a, 1 - a, 1 - b],
  X: [d, -d, 0],
  "X₁": [1 - d, d, 0],
  N: x,
  M: xz,
});
const mclc34 = ({ Y: [a, , b], F: [c, , d], H: [e, , f] }) => ({
  Y: [a, a, b],
  F: [c, c, d],
  H: [e, e, f],
  Z: z,
  I: [0.5, -0.5, 0.5],
  "F₁": [1 - c, -c, 1 - d],
  "H₁": [1 - e, -e, 1 - f],
  "Y₁": [1 - a, -a, -b],
  X: [0.5, -0.5, 0],
  N: x,
  M: xz,
});
const paths = [
  ["CUB", "ΓXMΓRX|MR", () => ({ X: y, M: xy, R: xyz })],
  [
    "FCC",
    "ΓXWKΓLUWLK|UX",
    () => ({
      X: xz,
      W: [0.5, 0.25, 0.75],
      K: [0.375, 0.375, 0.75],
      L: xyz,
      U: [0.625, 0.25, 0.625],
    }),
  ],
  ["BCC", "ΓHNΓPH|PN", () => ({ H: [0.5, -0.5, 0.5], N: z, P: quarter })],
  ["TET", "ΓXMΓZRAZ|XR|MA", () => ({ X: y, M: xy, Z: z, R: yz, A: xyz })],
  [
    "BCT1",
    "ΓXMΓZPNZ₁M|XP",
    ({ Z: [h] }) => ({
      X: z,
      M: [-0.5, 0.5, 0.5],
      Z: [h, h, -h],
      "Z₁": [-h, 1 - h, h],
      P: quarter,
      N: y,
    }),
  ],
  [
    "BCT2",
    "ΓXYΣΓZΣ₁NPY₁Z|XP",
    ({ Σ: [, h] }) => {
      const t = 2 * h - 0.5;
      return {
        X: z,
        Y: [-t, t, 0.5],
        Σ: [-h, h, h],
        Z: [0.5, 0.5, -0.5],
        "Σ₁": [h, 1 - h, -h],
        N: y,
        P: quarter,
        "Y₁": [0.5, 0.5, -t],
      };
    },
  ],
  [
    "ORC",
    "ΓXSYΓZURTZ|YT|UX|SR",
    () => ({ X: x, S: xy, Y: y, Z: z, U: xz, R: xyz, T: yz }),
  ],
  ["ORCF1", "ΓYTZΓXA₁Y|TX₁|XAZ|LΓ", orcf],
  [
    "ORCF2",
    "ΓYCDXΓZD₁HC|C₁Z|XH₁|HY|LΓ",
    ({ "C₁": [, , a], "D₁": [, , b], "H₁": [c] }) => ({
      Y: xz,
      C: [0.5, 0.5 - a, 1 - a],
      D: [0.5 - b, 0.5, 1 - b],
      X: yz,
      Z: xy,
      "D₁": [0.5 + b, 0.5, b],
      H: [1 - c, 0.5 - c, 0.5],
      "C₁": [0.5, 0.5 + a, a],
      "H₁": [c, 0.5 + c, 0.5],
      L: xyz,
    }),
  ],
  ["ORCF3", "ΓYTZΓXA₁Y|XAZ|LΓ", orcf],
  [
    "ORCI",
    "ΓXLTWRX₁ZΓYSW|L₁Y|Y₁Z",
    ({ X: [, a], Y: [b] }) => {
      const d = b - a,
        m = a + b - 0.5;
      return {
        X: [-a, a, a],
        L: [-m, m, 0.5 - d],
        T: z,
        W: quarter,
        R: y,
        "X₁": [a, 1 - a, -a],
        Z: [0.5, 0.5, -0.5],
        Y: [b, -b, b],
        S: x,
        "L₁": [m, -m, 0.5 + d],
        "Y₁": [1 - b, b, -b],
      };
    },
  ],
  [
    "ORCC",
    "ΓXSRAZΓYX₁A₁TY|ZT",
    ({ X: [t] }) => ({
      X: [t, t, 0],
      S: y,
      R: yz,
      A: [t, t, 0.5],
      Z: z,
      Y: [-0.5, 0.5, 0],
      "X₁": [-t, 1 - t, 0],
      "A₁": [-t, 1 - t, 0.5],
      T: [-0.5, 0.5, 0.5],
    }),
  ],
  [
    "HEX",
    "ΓMKΓALHA|LM|KH",
    () => ({
      M: x,
      K: [1 / 3, 1 / 3, 0],
      A: z,
      L: xz,
      H: [1 / 3, 1 / 3, 0.5],
    }),
  ],
  [
    "RHL1",
    "ΓLB₁|BZΓX|QFP₁Z|LP",
    ({ B: [h] }) => {
      const n = 0.75 - h / 2;
      return {
        L: x,
        "B₁": [0.5, 1 - h, h - 1],
        B: [h, 0.5, 1 - h],
        Z: xyz,
        X: [n, 0, -n],
        Q: [1 - n, n, 0],
        F: xy,
        "P₁": [1 - n, 1 - n, 1 - h],
        P: [h, n, n],
      };
    },
  ],
  [
    "RHL2",
    "ΓPZQΓFP₁Q₁LZ",
    ({ Q: [h] }) => {
      const n = 0.75 - h / 2;
      return {
        P: [1 - n, -n, 1 - n],
        Z: [0.5, -0.5, 0.5],
        Q: [h, h, h],
        F: [0.5, -0.5, 0],
        "P₁": [n, n - 1, n - 1],
        "Q₁": [1 - h, -h, -h],
        L: x,
      };
    },
  ],
  [
    "MCL",
    "ΓYHCEM₁AXH₁|MDZ|YD",
    ({ H: [, a, b] }) => ({
      Y: z,
      H: [0, a, b],
      C: yz,
      E: xyz,
      "M₁": [0.5, 1 - a, 1 - b],
      A: xy,
      X: y,
      "H₁": [0, 1 - a, 1 - b],
      M: [0.5, a, b],
      D: xz,
      Z: x,
    }),
  ],
  ["MCLC1", "ΓYFLI|I₁ZF₁|YX₁|XΓN|MΓ", mclc12],
  ["MCLC2", "ΓYFLI|I₁ZF₁|NΓM", mclc12],
  ["MCLC3", "ΓYFHZIF₁|H₁Y₁XΓN|MΓ", mclc34],
  ["MCLC4", "ΓYFHZI|H₁Y₁XΓN|MΓ", mclc34],
  [
    "MCLC5",
    "ΓYFLI|I₁ZHF₁|H₁Y₁XΓN|MΓ",
    (p) => {
      const {
        F: [a, , b],
        I: [c],
      } = p;
      return {
        ...mclc34(p),
        L: xyz,
        I: [c, 1 - c, 0.5],
        "I₁": [1 - c, c - 1, 0.5],
        "F₁": [1 - a, 1 - a, 1 - b],
      };
    },
  ],
  [
    "TRI a",
    "XΓY|LΓZ|NΓM|RΓ",
    () => ({ X: x, Y: y, L: xy, Z: z, N: xz, M: yz, R: xyz }),
  ],
  [
    "TRI b",
    "XΓY|LΓZ|NΓM|RΓ",
    () => ({
      X: [0, -0.5, 0],
      Y: x,
      L: [0.5, -0.5, 0],
      Z: [-0.5, 0, 0.5],
      N: [-0.5, -0.5, 0.5],
      M: z,
      R: [0, -0.5, 0.5],
    }),
  ],
].map(([name, path, signature]) => {
  const names = path.split("|").flatMap((run) => {
    const labels = run.match(/[A-ZΓΣ]₁?/gu);
    return labels.slice(1).flatMap((s, i) => [labels[i], s]);
  });
  return { name, names, signature };
});

// The MP YAML stores fractional coordinates to seven decimal places.
const same = (a, b) => a.every((v, k) => Math.abs(v - b[k]) < 2e-7);
const subscript = (n) => String(n).replace(/\d/g, (d) => "₀₁₂₃₄₅₆₇₈₉"[d]);

export function labelExpandedPath(m) {
  const ids = m.seg.flatMap(([i, j]) => [i, j - 1]);
  const supplied = new Map(m.labels);
  if (ids.every((i) => supplied.has(i))) return;
  const matches = paths.filter(({ names, signature }) => {
    if (names.length !== ids.length) return false;
    const observed = Object.fromEntries(names.map((s, k) => [s, m.q[ids[k]]]));
    const expected = { Γ: [0, 0, 0], ...signature(observed) };
    return names.every((s, k) => {
      const i = ids[k];
      return (
        (!supplied.has(i) || supplied.get(i) === s) && same(m.q[i], expected[s])
      );
    });
  });
  const match = matches.length === 1 ? matches[0] : null;
  // A supplied label on one side of a continuous segment join also
  // describes its repeated endpoint. Respect distinct names at breaks.
  const explicit = new Map();
  for (const [i, label] of supplied) {
    const key = m.q[i].join(",");
    explicit.set(
      key,
      explicit.has(key) && explicit.get(key) !== label ? null : label,
    );
  }
  const points = [];
  for (const [k, i] of ids.entries()) {
    if (supplied.has(i)) continue;
    const q = m.q[i];
    let label = match?.names[k] ?? explicit.get(q.join(","));
    if (!label && q.every((v) => Math.abs(v - Math.round(v)) < 1e-7))
      label = "Γ";
    if (!label) {
      let index = points.findIndex((p) => same(q, p));
      if (index < 0) index = points.push(q) - 1;
      label = "q" + subscript(index + 1);
    }
    supplied.set(i, label);
  }
  m.labels = [...supplied].sort(([a], [b]) => a - b);
  m.pathLabelSource = match
    ? "Setyawan–Curtarolo (" + match.name + ")"
    : "Numbered q points";
}
