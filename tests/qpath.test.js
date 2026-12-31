import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";
import { parseJson } from "../src/data.js";

// Endpoints and reciprocal distances from MP Harmonic v1.1, mp-945184.
// https://doi.org/10.5281/zenodo.20196565 (CC BY 4.0). Omit interior
// q samples and use a dummy frequency array for the axis regression.
function monoclinic() {
  const G = [0, 0, 0],
    Y = [0, 0, 0.5],
    H = [0, 0.4982155, 0.5021117],
    C = [0, 0.5, 0.5],
    E = [0.5, 0.5, 0.5],
    M1 = [0.5, 0.5017845, 0.4978883],
    A = [0.5, 0.5, 0],
    X = [0, 0.5, 0],
    H1 = [0, 0.5017845, 0.4978883],
    M = [0.5, 0.4982155, 0.5021117],
    D = [0.5, 0, 0.5],
    Z = [0.5, 0, 0];
  const q = [
    G,
    Y,
    Y,
    H,
    H,
    C,
    C,
    E,
    E,
    M1,
    M1,
    A,
    A,
    X,
    X,
    H1,
    M,
    D,
    D,
    Z,
    Y,
    D,
  ];
  const lengths = [
    0, 0.0678613, 0.18456, 0.1850668, 0.2588628, 0.2593696, 0.3269456,
    0.4007416, 0.4683176, 0.5850163, 0.6528776, 0.7266736,
  ];
  return {
    cell: {
      types: ["Si"],
      pos: [[0, 0, 0]],
      lattice: [
        [1, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
      ],
    },
    expandedBands: {
      q,
      x: lengths.slice(1).flatMap((v, i) => [lengths[i], v]),
      segments: Array(11).fill(2),
      labels: [],
      frequencyTHz: q.map(() => [-0.4, 1, 5]),
    },
  };
}
test("MP monoclinic endpoints retain their distances, close ticks and discontinuities on screen and in export", async () => {
  const file = monoclinic();
  const original = structuredClone(file.expandedBands);
  const { m } = await parseJson(file);
  assert.equal(m.pathLabelSource, "Setyawan–Curtarolo (MCL)");
  assert.deepEqual(m.q, original.q);
  assert.deepEqual(m.x, original.x);
  const vite = await createServer({
    configFile: false,
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  try {
    const { scale } = await vite.ssrLoadModule("/src/Chart.jsx");
    for (const [width, height, print, fonts] of [
      [290, 290, false],
      [735, 400, false],
      [720, 505, true, 22],
      [1000, 595, true, 17],
    ]) {
      const { labels, x, bottom, spacing, fs } = scale(
        m,
        "THz",
        width,
        height,
        print,
        fonts,
      );
      assert.deepEqual(
        labels.map((t) => t.s),
        ["Γ", "Y", "H", "C", "E", "M₁", "A", "X", "H₁|M", "D", "Z|Y", "D"],
      );
      assert.equal(labels[2].x, x(3));
      assert.equal(labels[3].x, x(5));
      assert.ok(labels[3].x > labels[2].x);
      assert.notEqual(labels[2].row, labels[3].row);
      assert.notEqual(labels[4].row, labels[5].row);
      assert.ok(
        labels.every(
          (t) => t.row < 2 && bottom + fs + 9 + t.row * spacing < height,
        ),
      );
      assert.deepEqual(labels[8].details, [
        "H₁  (0, 0.5017845, 0.4978883)",
        "M  (0.5, 0.4982155, 0.5021117)",
      ]);
    }
  } finally {
    await vite.close();
  }
});
test("A conflicting coordinate or author label prevents inference of the standard path", async () => {
  const file = monoclinic();
  file.expandedBands.q[16] = [0.5, 0.4982155, 0.5022117];
  const { m } = await parseJson(file);
  assert.equal(m.pathLabelSource, "Numbered q points");
  assert.equal(m.labels[0][1], "Γ");
  assert.equal(m.labels[1][1], "q₁");
  assert.equal(m.labels[20][1], "q₁");
  assert.ok(m.labels.every(([, name]) => !name.includes("(")));
  const supplied = monoclinic();
  supplied.expandedBands.labels = [[1, "CUSTOM"]];
  const parsed = await parseJson(supplied);
  assert.equal(parsed.m.pathLabelSource, "Numbered q points");
  assert.equal(parsed.m.labels[1][1], "CUSTOM");
  assert.equal(parsed.m.labels[2][1], "CUSTOM");
});
test("The full hexagonal path is recognized including rounded 1/3 coordinates", async () => {
  const file = monoclinic();
  const G = [0, 0, 0],
    M = [0.5, 0, 0],
    K = [0.3333333, 0.3333333, 0],
    A = [0, 0, 0.5],
    L = [0.5, 0, 0.5],
    H = [0.3333333, 0.3333333, 0.5];
  const q = [G, M, M, K, K, G, G, A, A, L, L, H, H, A, L, M, K, H];
  file.expandedBands = {
    q,
    segments: Array(9).fill(2),
    frequencyTHz: q.map(() => [0, 1, 2]),
  };
  const { m } = await parseJson(file);
  assert.equal(m.pathLabelSource, "Setyawan–Curtarolo (HEX)");
  assert.deepEqual(
    m.labels.map(([, s]) => s),
    Array.from("ΓMMKKΓΓAALLHHALMKH"),
  );
});
