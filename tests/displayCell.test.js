import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import init, { analyze_cell } from "@spglib/moyo-wasm";
import { conventionalDisplay, displayMode } from "../src/displayCell.js";
import { geometry, modes } from "../src/crystal.js";
import { cart, dot, parseJson } from "../src/data.js";
import { parameters } from "../src/symmetry.js";

await init({
  module_or_path: readFileSync(
    new URL(
      "../node_modules/@spglib/moyo-wasm/moyo_wasm_bg.wasm",
      import.meta.url,
    ),
  ),
});
function analyze(m) {
  const codes = new Map([...new Set(m.types)].map((name, i) => [name, i + 1]));
  return analyze_cell(
    JSON.stringify({
      lattice: { basis: m.lattice.flat() },
      positions: m.pos,
      numbers: m.types.map((t) => codes.get(t)),
    }),
    0.001,
    "Standard",
  );
}
function near(a, b, tol = 1e-8) {
  assert.equal(a.length, b.length);
  a.forEach((v, j) =>
    assert.ok(Math.abs(v - b[j]) < tol, v + " differs from " + b[j]),
  );
}

// Test fixtures retain only the Sn and Sm relaxed primitive geometries
// from W.-K. Li, PhononBench-MP40 V1, mp-55 and mp-69, CC BY 4.0.
// https://doi.org/10.57760/sciencedb.38735 · https://creativecommons.org/licenses/by/4.0/
const sn = {
  types: ["Sn"],
  pos: [[0, 0, 0]],
  lattice: [
    [3.3471124634418032, 0.013081721545954996, 1.4271323332090006e-7],
    [-1.656254440264115, 2.90863442245175, -5.06696476e-7],
    [-0.845429136519283, -1.460857639615696, 2.890411303995818],
  ],
};
const sm = {
  types: Array(4).fill("Sm"),
  pos: [
    [0, 0, 0],
    [0, 0, 0.5],
    [0.333333333333334, 0.666666666666667, 0.25],
    [0.666666666666667, 0.333333333333333, 0.750000000000001],
  ],
  lattice: [
    [3.643220811132508, 0, 0],
    [-1.821610405566255, 3.1551217740368993, 0],
    [0, 0, 11.886910927373286],
  ],
};
test("MP40 Sn maps to a closed conventional I-centered box and Sm keeps its input metric", () => {
  const r = analyze(sn);
  const c = conventionalDisplay(sn, r);
  assert.equal(r.number, 139);
  assert.equal(c.multiplicity, 2);
  assert.deepEqual(c.pos, [
    [0, 0, 0],
    [0.5, 0.5, 0.5],
  ]);
  assert.deepEqual(c.images, [
    [0, 0, 0, 0],
    [1, 1, 1, 0],
  ]);
  near(parameters(c.lattice).angles, [90, 90, 90]);
  near(
    parameters(c.lattice).lengths,
    [4.08765860957, 4.08765860957, 3.37571119627],
  );
  const g = geometry(
    c,
    [1, 1, 1],
    1.15,
    { "Sn-Sn": { max: 3.36 } },
    {
      ranges: [
        [0, 1],
        [0, 1],
        [0, 1],
      ],
      closed: true,
    },
  );
  assert.equal(g.n, 9);
  assert.equal(g.bonds.length, 16);
  near([g.pairs[0].nearest], [Math.hypot(...sn.lattice[0])]);
  const h = conventionalDisplay(sm, analyze(sm));
  assert.equal(h.multiplicity, 1);
  assert.deepEqual(h.types, sm.types);
  near(h.lattice.flat(), sm.lattice.flat());
});

test("Rotation and complex Bloch phase hold across translation, centering and wrapping at finite q", async () => {
  const cells = [sn, sm];
  for (const file of ["phonix-gaas", "si"]) {
    const data = readFileSync(
      new URL("../public/data/" + file + ".json.gz", import.meta.url),
    );
    const { m } = await parseJson(JSON.parse(gunzipSync(data)));
    cells.push({ lattice: m.lattice, pos: m.pos, types: m.types });
  }
  for (const m of cells) {
    const before = structuredClone(m);
    const r = analyze(m);
    const c = conventionalDisplay(m, r);
    assert.equal(c.types.length, r.std_cell.positions.length);
    assert.equal(
      c.multiplicity,
      m.types[0] === "Sm" ? 1 : m.types[0] === "Sn" ? 2 : 4,
    );
    assert.ok(c.pos.flat().every((v) => v >= 0 && v < 1));
    const mode = {
      q: [0.125, -0.25, 0.375],
      vector: Float32Array.from(
        { length: 6 * m.types.length },
        (_, i) => (i + 1) / 12,
      ),
      key: 31,
    };
    const original = structuredClone(mode);
    const converted = displayMode(c, mode);
    assert.equal(converted.key, 31);
    const g = geometry(
      c,
      [2, 1, 1],
      0,
      {},
      {
        ranges: [
          [-1, 1],
          [0, 1],
          [0, 1],
        ],
        closed: true,
      },
    );
    const u = modes(g, converted.vector, converted.q);
    for (let j = 0; j < g.n; j++) {
      const [a, b, d, k] = g.explicit.subarray(4 * j, 4 * j + 4);
      const site = c.images[k][3];
      // Calculate the unfolded original image directly from the displayed position.
      const f = c.pos[k].map((v, axis) => v + [a, b, d][axis]);
      const source = cart(f, c.transform).map(
        (v, axis) => v + r.std_origin_shift[axis] - m.pos[site][axis],
      );
      near(source, source.map(Math.round));
      assert.equal(c.types[k], m.types[site]);
      const angle = 2 * Math.PI * dot(source, mode.q);
      const re = Array.from(mode.vector.slice(6 * site, 6 * site + 3));
      const im = Array.from(mode.vector.slice(6 * site + 3, 6 * site + 6));
      const expected = cart(
        re.map((v, i) => v * Math.cos(angle) - im[i] * Math.sin(angle)),
        c.rotation,
      );
      const quadrature = cart(
        im.map((v, i) => v * Math.cos(angle) + re[i] * Math.sin(angle)),
        c.rotation,
      );
      near(u.subarray(6 * j, 6 * j + 6), [...expected, ...quadrature], 1e-6);
    }
    assert.deepEqual(mode, original);
    assert.deepEqual(m, before);
    assert.equal(displayMode(null, mode), mode);
    assert.equal(displayMode(c, null), null);
    assert.equal(displayMode(c, { ...mode, vector: [0] }), null);
  }
});

test("Display derives distances from the supplied geometry and rejects unverified transforms", () => {
  const r = analyze(sn);
  const actual = structuredClone(sn);
  actual.lattice[0][0] += 0.0001;
  const c = conventionalDisplay(actual, r);
  assert.ok(c);
  near([parameters(c.lattice).volume], [2 * parameters(actual.lattice).volume]);
  assert.ok(
    Math.abs(parameters(c.lattice).volume - 2 * parameters(sn.lattice).volume) >
      1e-5,
  );
  for (const change of [
    { std_linear: null },
    { std_linear: [1, 0, 0, 0, 1, 0, 0, 0, 0.5] },
    { std_linear: [1, 0, 0, 0, 1, 0, 0, 0, 5] },
    { std_linear: [1, 0, 0, 0, 1, 0, 0, 0, -2] },
    { std_linear: [1, 0, 0, 0, 1, 0, 0, 0, 2] },
    { std_origin_shift: [NaN, 0, 0] },
    { std_origin_shift: [0.2, 0.1, 0.4] },
    { std_rotation_matrix: [1, 0, 0, 0, 2, 0, 0, 0, 0.5] },
    { std_cell: { ...r.std_cell, numbers: [1, 2] } },
    {
      std_cell: {
        ...r.std_cell,
        positions: [
          [0, 0, 0],
          [0, 0, 0],
        ],
      },
    },
  ])
    assert.equal(conventionalDisplay(sn, { ...r, ...change }), null);
  assert.equal(conventionalDisplay(null, null), null);
});
