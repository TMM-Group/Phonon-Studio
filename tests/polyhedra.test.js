import { test } from "node:test";
import assert from "node:assert/strict";
import { geometry, modes } from "../src/crystal.js";
import { withPolyhedra, imageModes } from "../src/polyhedra.js";

const gaas = {
  lattice: [
    [0, 2.8, 2.8],
    [2.8, 0, 2.8],
    [2.8, 2.8, 0],
  ],
  types: ["Ga", "As"],
  pos: [
    [0, 0, 0],
    [0.25, 0.25, 0.25],
  ],
};
const bto = {
  lattice: [
    [4, 0, 0],
    [0, 4, 0],
    [0, 0, 4],
  ],
  types: ["Ba", "Ti", "O", "O", "O"],
  pos: [
    [0, 0, 0],
    [0.5, 0.5, 0.5],
    [0.5, 0.5, 0],
    [0, 0.5, 0.5],
    [0.5, 0, 0.5],
  ],
};
const build = (m, reps = [1, 1, 1], center, ratio) =>
  withPolyhedra(geometry(m, reps, 0), m, center, ratio);

test("GaAs completes the tetrahedron across cell faces without changing the input cell", () => {
  const g = build(gaas);
  const { center, count, fit, faces, shifts } = g.poly;
  assert.equal(g.n, 2);
  assert.equal(g.bonds.length, 0);
  assert.equal(center, "Ga");
  assert.equal(count, 1);
  assert.equal(fit.n, 5);
  assert.equal(fit.bonds.length, 8);
  assert.equal(shifts.length, 12);
  assert.equal(faces.length, 16);
  const vec = (i) => [0, 1, 2].map((j) => fit.atoms[i * 7 + j] - fit.atoms[j]);
  for (let i = 1; i < 5; i++)
    assert.ok(Math.abs(Math.hypot(...vec(i)) - Math.sqrt(3) * 1.4) < 1e-6);
  for (let k = 0; k < faces.length; k += 4) {
    const [a, b, c] = [0, 1, 2].map((i) => vec(faces[k + i]));
    assert.equal(faces[k + 3], 7);
    // Front faces must point out of the hull under WebGL culling.
    const signed =
      a[0] * (b[1] * c[2] - c[1] * b[2]) +
      a[1] * (b[2] * c[0] - c[2] * b[0]) +
      a[2] * (b[0] * c[1] - c[0] * b[1]);
    assert.ok(signed > 0);
  }
});

test("Perovskite Ti octahedra share their oxygen vertices. Ba facets hide fan diagonals", () => {
  const { poly } = build(bto, [2, 2, 2]);
  assert.equal(poly.center, "Ti");
  assert.equal(poly.count, 8);
  assert.equal(poly.fit.n, 40 + 12);
  assert.equal(poly.fit.bonds.length, 8 * 6 * 2);
  assert.equal(poly.faces.length, 8 * 8 * 4);
  const { faces, fit } = build(bto, [1, 1, 1], "Ba").poly;
  assert.equal(fit.bonds.length, 12 * 2);
  assert.equal(faces.length, 20 * 4);
  let edges = 0;
  for (let k = 3; k < faces.length; k += 4)
    for (const bit of [1, 2, 4]) if (faces[k] & bit) edges++;
  assert.equal(edges, 24 * 2); // 8 triangles + 6 squares, each edge belongs to two faces.
});

test("Skew lattices use translations beyond one cell and the signed phase of every image", () => {
  const m = {
    lattice: [
      [1, 0, 0],
      [3, 1, 0],
      [0, 0, 1],
    ],
    types: ["Si"],
    pos: [[0, 0, 0]],
  };
  const g = build(m),
    { shifts, fit } = g.poly;
  assert.equal(fit.n, 7);
  assert.ok(shifts.includes(-3) && shifts.includes(3));
  const vector = Float32Array.of(0.1, 0.2, 0.3, -0.2, 0.3, 0.6),
    q = [0.125, 0.25, -0.375];
  const out = imageModes(g, modes(g, vector, q), { vector, q });
  for (let i = 0; i < shifts.length; i += 4) {
    const angle =
      2 * Math.PI * q.reduce((sum, v, j) => sum + v * shifts[i + j], 0);
    for (const t of [-0.23, 0.3, 1.05]) {
      for (let j = 0; j < 3; j++) {
        const k = (g.n + i / 4) * 6 + j;
        const value = out[k] * Math.cos(t) + out[k + 3] * Math.sin(t);
        const expected =
          vector[j] * Math.cos(t - angle) + vector[j + 3] * Math.sin(t - angle);
        assert.ok(Math.abs(value - expected) < 1e-6);
      }
    }
  }
});

test("Open shells and excessive image searches return a reason and retain plain geometry", () => {
  const sheet = {
    lattice: [
      [3, 0, 0],
      [0, 3, 0],
      [0, 0, 20],
    ],
    types: ["Si"],
    pos: [[0, 0, 0]],
  };
  const open = build(sheet);
  assert.equal(open.poly.count, 0);
  assert.match(open.poly.warning, /closed shell/);
  assert.equal(open.poly.fit, undefined);
  const skew = build({
    ...sheet,
    lattice: [
      [1, 0, 0],
      [0, 1, 0],
      [0, 1, 1e-6],
    ],
  });
  assert.match(skew.poly.warning, /search limit/);
  const large = build(sheet, [20, 20, 11]);
  assert.match(large.poly.warning, /4,000/);
  assert.equal(large.n, 4400);
});

test("Custom negative and cropped bounds retain coordination shells and exact species colors", () => {
  const g = withPolyhedra(
    geometry(
      bto,
      [1, 1, 1],
      1.15,
      {},
      {
        ranges: [
          [-0.6, -0.4],
          [0.4, 0.6],
          [0.4, 0.6],
        ],
        scheme: "VESTA",
      },
    ),
    bto,
    "Ti",
  );
  assert.equal(g.n, 1);
  assert.equal(g.poly.count, 1);
  assert.equal(g.poly.fit.n, 7);
  assert.equal(g.poly.faces.length, 32);
  const o = g.poly.fit.atoms;
  for (let i = 1; i < 7; i++)
    assert.ok(
      Math.abs(
        Math.hypot(o[i * 7] - o[0], o[i * 7 + 1] - o[1], o[i * 7 + 2] - o[2]) -
          2,
      ) < 1e-6,
    );
  assert.deepEqual(g.poly.tint, g.paletteRGB[1]);
});
