import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync as read } from "node:fs";
import { CM, decode, packed, parseJson, phonopy, table } from "../src/data.js";
import { geometry, modes } from "../src/crystal.js";
import { pxUrl } from "../src/catalog.js";
const json = (name) =>
  JSON.parse(decode(read("public/data/" + name + ".json.gz")));
test("Phonix GaAs path breaks, frequencies and mode geometry", async () => {
  const d = await parseJson(json("phonix-gaas"));
  assert.equal(d.m.q.length, 178);
  assert.equal(d.m.nb, 6);
  assert.ok(d.m.seg.some(([i]) => i === 52));
  assert.ok(Math.abs(d.m.freq[5] - 8.07551) < 0.0001);
  const u = d.get(14, 4);
  const g = geometry(d.m, [3, 3, 2]);
  assert.equal(g.n, 36);
  assert.ok(g.bonds.length > 40);
  assert.ok(modes(g, u, d.m.q[14]).every(Number.isFinite));
});
test("PhononDB silicon, C++/WASM", async () => {
  const d = await parseJson(json("si"));
  assert.ok(Math.abs(d.m.freq[5] - 15.28718) < 0.0001);
  assert.equal((await d.get(23, 1)).length, 12);
});
test("Experimental strain models with no extrapolation", async () => {
  for (const name of ["GaAs", "Si", "BaTiO3"]) {
    const j = json(name + "-model");
    const d = await parseJson(j, 0.7);
    assert.equal(d.m.freq.length, d.m.nb * d.m.q.length);
    assert.ok(d.m.freq.every(Number.isFinite));
    assert.ok((await d.get(27, 3)).every(Number.isFinite));
    await assert.rejects(parseJson(j, 4));
  }
});
test("MP band-major frequencies, complex displacements and path distance", async () => {
  const j = {
    qpoints: [
      [0, 0, 0],
      [0, 0.5, 0],
    ],
    structure: {
      lattice: {
        matrix: [
          [2, 0, 0],
          [0, 2, 0],
          [0, 0, 2],
        ],
      },
      sites: [{ label: "Si", abc: [0, 0, 0] }],
    },
    frequencies: [
      [0, 2],
      [0, 3],
      [0, 4],
    ],
    eigendisplacements: Array.from({ length: 3 }, () =>
      Array.from({ length: 2 }, () => [["(-2e-6-2e-6j)", "1e-6j", "0j"]]),
    ),
  };
  const d = await parseJson(j);
  assert.deepEqual([...d.m.freq], [0, 0, 0, 2, 3, 4]);
  assert.equal(d.m.x[1], 0.25);
  assert.ok(Math.abs(d.get(1, 1)[3] + 2 / 3) < 1e-6);
});
test("Band YAML indexed by byte including Unicode, CRLF and imaginary modes", async () => {
  const raw =
    `nqpoint: 1
natom: 1
lattice: [[1,0,0],[0,1,0],[0,0,1]]
labels: [['Γ','Γ']]
points:
- symbol: H
  coordinates: [0,0,0]
  mass: 1
phonon:
- q-position: [ 0,0,0 ]
  distance: 0
  band:
` +
    [-2, 0, 4]
      .map(
        (f) => `  - frequency: ${f}
    eigenvector:
    - # atom 1
      - [ 0.0, 0.0 ]
      - [ 1.0, 0.0 ]
      - [ 0.0, 0.0 ]
`,
      )
      .join("");
  const d = await phonopy(
    new Blob([
      raw
        .replace("  - frequency: -2", "  - #1\n    frequency: -2")
        .replaceAll("  - frequency:", "  - #\n    frequency:")
        .replaceAll("\n", "\r\n"),
    ]),
  );
  assert.equal(d.m.freq[0], -2);
  assert.deepEqual([...(await d.get(0, 2))], [0, 1, 0, 0, 0, 0]);
});
test("Phonopy phase includes the atom and lattice translation exactly once", () => {
  const u = packed(
    [
      [
        [1, 0],
        [0, 0],
        [0, 0],
      ],
    ],
    { types: ["H"], pos: [[0.5, 0, 0]] },
    [0.5, 0, 0],
    [1],
  );
  assert.ok(Math.abs(u[3] - 1) < 1e-6);
  assert.ok(
    Math.abs(
      modes({ cells: new Float32Array([1, 0, 0]), n: 1 }, u, [0.5, 0, 0])[3] +
        1,
    ) < 1e-6,
  );
});
test("QE and CSV units and input validation", () => {
  assert.equal(table("0 0\n1 " + CM, "si.freq.gp").m.freq[1], 1);
  assert.equal(table("distance,f\n0,0\n1,-2", "x.csv").m.freq[1], -2);
  assert.throws(() => table("0 0\n1 a", "bad.gp"));
  assert.match(pxUrl("2534"), /data_0002001-0003000\/mp-2534.html/);
});

test("Credits distinguish verified rights from a matching material ID", async () => {
  const { credit, record, featured, originalRecord } =
    await import("../src/catalog.js");
  const index = json("index");
  const find = (id) => record(index.find(([i, , s]) => i === id && s === "DB"));
  const example = record(featured[1]);
  assert.match(credit(example, {}), /CC BY 4.0/);
  assert.match(originalRecord(example), /634c64a4/);
  const bate = find("1000");
  assert.match(originalRecord(bate), /bv73c496r$/);
  assert.match(credit(bate, {}), /Verify the original NIMS Rights/);
  const missing = record(["7", "Example", "DB"]);
  assert.match(originalRecord(missing), /nims.4197$/);
  assert.match(
    credit(record(featured[2]), {}),
    /materialsproject.org\/about\/terms/,
  );
  assert.match(
    credit(record(featured[2]), {}),
    /where applicable, CC BY 4.0 https:\/\/creativecommons.org/,
  );
  assert.equal(originalRecord({ source: "file" }), null);
});
