import { test } from "node:test";
import assert from "node:assert/strict";
import { geometry, modes, camera, fit } from "../src/crystal.js";
import { renderer } from "../src/render.js";

const lattice = [
  [0, 2.82, 2.82],
  [2.82, 0, 2.82],
  [2.82, 2.82, 0],
];
const gaas = {
  lattice,
  types: ["Ga", "As"],
  pos: [
    [0, 0, 0],
    [0.25, 0.25, 0.25],
  ],
};

test("Neighbor bins match a brute force search in a nonorthogonal supercell", () => {
  const g = geometry(gaas, [3, 2, 4]);
  const expected = [],
    pairs = [];
  for (let i = 0; i < g.n; i++) {
    for (let j = 0; j < i; j++) {
      const d = Math.hypot(
        ...[0, 1, 2].map(
          (axis) => g.atoms[7 * i + axis] - g.atoms[7 * j + axis],
        ),
      );
      const r = (k) => (k % 2 ? 1.19 : 1.22);
      if (d > 0.1 && d < (r(i) + r(j)) * 1.15) expected.push([i, j]);
    }
  }
  for (let i = 0; i < g.bonds.length; i += 2)
    pairs.push([g.bonds[i], g.bonds[i + 1]]);
  assert.deepEqual(pairs.sort(), expected.sort());
  assert.equal(geometry(gaas, [3, 2, 4], 0).bonds.length, 0);
});

test("Translated cell phases use the same q for all basis sites", () => {
  const g = geometry(gaas, [2, 4, 3]);
  const u = Float32Array.from({ length: 12 }, (_, i) => (i - 6) / 8);
  const q = [0.125, -0.25, 0.375];
  const out = modes(g, u, q);
  for (let i = 0; i < g.n; i++) {
    const a = Math.floor(i / 24),
      b = Math.floor(i / 6) % 4,
      c = Math.floor(i / 2) % 3;
    const theta = 2 * Math.PI * (a * q[0] + b * q[1] + c * q[2]);
    for (let j = 0; j < 3; j++) {
      const k = (i % 2) * 6 + j;
      const re = u[k] * Math.cos(theta) - u[k + 3] * Math.sin(theta);
      const im = u[k] * Math.sin(theta) + u[k + 3] * Math.cos(theta);
      assert.ok(Math.abs(out[i * 6 + j] - re) < 1e-6);
      assert.ok(Math.abs(out[i * 6 + j + 3] - im) < 1e-6);
    }
  }
});

test("Changing q updates one input cell without re-uploading supercell geometry", () => {
  const uploads = [];
  // A small WebGL spy counts only bytes passed by the renderer to texture calls.
  const gl = new Proxy(
    {
      getShaderParameter: () => true,
      getProgramParameter: () => true,
      texImage2D(...args) {
        uploads.push(["full", args.at(-1).byteLength]);
      },
      texSubImage2D(...args) {
        uploads.push(["part", args.at(-1).byteLength]);
      },
    },
    { get: (target, key) => target[key] ?? (() => {}) },
  );
  const engine = renderer({ getContext: () => gl, width: 600, height: 400 });
  const g = geometry(gaas, [30, 30, 30]),
    r = camera(0.2, 0.5);
  assert.equal(g.n, 54000);
  assert.equal(g.bonds.length, 0);
  const box = fit(g, r, 600, 400, false);
  const settings = { amplitude: 0.2, size: 1 };
  const first = { vector: new Float32Array(12), q: [0, 0, 0] };
  engine.draw(g, first, r, box, settings, 0);
  engine.draw(g, first, r, box, settings, 0.1);
  engine.draw(g, { ...first, q: [0.1, 0, 0.1] }, r, box, settings, 0.15);
  assert.deepEqual(
    uploads.map(([kind]) => kind),
    ["full", "part"],
  );
  assert.ok(uploads[0][1] < 1_800_000);
  assert.equal(uploads[1][1], 64);
  engine.dispose();
});

test("Custom fractional boundary includes upper faces and preserves site mappings and signed q phases", async () => {
  const { boundaryImages } = await import("../src/boundary.js");
  const ranges = [
    [-1, 0],
    [0, 1],
    [0, 1],
  ];
  assert.equal(boundaryImages(gaas, ranges, false).count, 2);
  assert.equal(boundaryImages(gaas, ranges, true).count, 9);
  const g = geometry(
    gaas,
    [1, 1, 1],
    1.15,
    {},
    { ranges, closed: true, scheme: "Jmol" },
  );
  assert.equal(g.n, 9);
  assert.deepEqual(g.colors, { Ga: "#c28f8f", As: "#bd80e3" });
  assert.equal(g.explicit[0], -1);
  const u = Float32Array.from({ length: 12 }, (_, i) => i + 1);
  const q = [0.25, 0, 0];
  const result = modes(g, u, q);
  assert.ok(Math.abs(result[0] - u[3]) < 1e-6);
  assert.ok(Math.abs(result[3] + u[0]) < 1e-6);
  assert.equal(g.edges.length, 72);
  assert.ok(
    boundaryImages(gaas, [
      [0, 0.1],
      [0.1, 0.2],
      [0.1, 0.2],
    ]).error,
  );
  assert.ok(
    boundaryImages(gaas, [
      [-50, 50],
      [-50, 50],
      [-50, 50],
    ]).error,
  );
});

test("Custom boundary box also connects the correct species and uses an explicit GPU map", () => {
  const g = geometry(
    gaas,
    [1, 1, 1],
    1.15,
    {},
    {
      ranges: [
        [-1, 0],
        [0, 1],
        [0, 1],
      ],
      closed: true,
    },
  );
  assert.ok(g.bonds.length > 0);
  const tex = [];
  const uniforms = {};
  const gl = new Proxy(
    {
      getShaderParameter: () => true,
      getProgramParameter: () => true,
      getUniformLocation: (_, k) => k,
      uniform1i: (k, v) => {
        uniforms[k] = v;
      },
      texImage2D: (...args) => tex.push(args.at(-1)),
    },
    { get: (target, key) => target[key] ?? (() => {}) },
  );
  const e = renderer({ getContext: () => gl, width: 600, height: 400 });
  const r = camera(0, 0);
  e.draw(
    g,
    { vector: new Float32Array(12), q: [0.25, 0, 0] },
    r,
    fit(g, r, 600, 400, true),
    { amplitude: 0.2, size: 1 },
    0,
  );
  assert.equal(uniforms.imageStart, 0);
  assert.deepEqual(
    tex[0].slice(
      uniforms.imageBase * 4,
      uniforms.imageBase * 4 + g.explicit.length,
    ),
    g.explicit,
  );
});

test("Shared edges are drawn once, including fractional and negative display limits", () => {
  const reps = [3, 3, 2];
  const plain = geometry(gaas, reps);
  const grid = geometry(gaas, reps, 1.15, {}, { grid: true });
  assert.equal(plain.edges.length / 6, 12);
  assert.equal(grid.edges.length / 6, 4 * 4 + 4 * 3 + 4 * 3);
  assert.deepEqual(grid.bonds, plain.bonds);
  assert.deepEqual(grid.atoms, plain.atoms);
  const shifted = geometry(
    gaas,
    reps,
    1.15,
    {},
    {
      ranges: [
        [-0.5, 1.5],
        [-1, 0],
        [0, 2],
      ],
      grid: true,
    },
  );
  const segments = new Set();
  for (let i = 0; i < shifted.edges.length; i += 6)
    segments.add(shifted.edges.slice(i, i + 6).join(","));
  assert.equal(segments.size, 4 * 2 + 2 * 3 + 3 * 4);
  assert.equal(segments.size * 6, shifted.edges.length);
});

test("Wrapping an input atom keeps its original translation in a nonzero-q mode", () => {
  const site = { lattice, types: ["Ga"], pos: [[1, -0.75, 0]] };
  const g = geometry(site, [1, 1, 1]);
  assert.equal(g.n, 1);
  assert.deepEqual(
    Array.from(g.explicit, (x) => x || 0),
    [-1, 1, 0, 0],
  );
  const u = modes(g, [1, 0, 0, 0, 0, 0], [0.25, 0, 0]);
  assert.ok(Math.abs(u[0]) < 1e-7);
  assert.equal(u[3], -1);
});
