import { test } from "node:test";
import assert from "node:assert/strict";
import { mergeExpanded, methods } from "../src/expandedCatalog.js";
import { buildCatalog, matchRows, isBand } from "../src/library.js";
import { parseJson } from "../src/data.js";
import { record, credit } from "../src/catalog.js";

test("actual published availability, same MP ID across methods, stable labels distinct from imaginary frequency", async () => {
  const meta = [
    "BaTiO3",
    221,
    null,
    "",
    "phonon-calculation-output/resume_le40_gpu0/example.yaml",
    "completed-phonon unStable",
  ];
  const band = [
    "BaTiO3",
    221,
    -0.5,
    "bands/5020.json.gz",
    "mp_1-20000.tar",
    "",
  ];
  const rows = mergeExpanded([
    [
      "MP40",
      "mp40-index",
      {
        rows: {
          5020: meta,
          5021: ["Si", 227, null, "", "example.yaml", "Stable"],
        },
      },
    ],
    ["MPH", "mp-harmonic-data-0", { rows: { 5020: band } }],
    [
      "MP40",
      "mp40-data-0",
      {
        rows: {
          5020: [
            ...meta.slice(0, 2),
            -1,
            "bands/5020.json.gz",
            ...meta.slice(4),
          ],
        },
      },
    ],
    ["MP40", "mp40-index", { rows: { 5020: meta } }],
  ]);
  assert.equal(rows.length, 3);
  const c = await buildCatalog([[], [], {}, {}, {}], {}, rows);
  assert.deepEqual(c.coverage.MP40, { indexed: 2, bands: 1 });
  const m = matchRows(c, "mp-5020", "All sources", "All records", "MLP");
  assert.equal(m.length, 1);
  assert.equal(m[0][2], "MP40");
  assert.equal(methods.MPH, "DFT");
  assert.ok(isBand(m[0]));
  assert.match(record(m[0]).url, /mp40-data-0/);
  assert.match(credit(record(m[0]), {}), /MatterSim/);
  const only = matchRows(c, "", "PhononBench-MP40", "MP40 stable label");
  assert.equal(only.length, 1);
  assert.ok(!isBand(only[0]));
  assert.equal(
    matchRows(c, "", "PhononBench-MP40", "Imaginary modes").length,
    1,
  );
});
test("expanded band payload retains q vectors, boundaries and negative THz", async () => {
  const d = await parseJson({
    cell: {
      types: ["Si"],
      pos: [[0, 0, 0]],
      lattice: [
        [3, 0, 0],
        [0, 3, 0],
        [0, 0, 3],
      ],
    },
    expandedBands: {
      q: [
        [0, 0, 0],
        [0.5, 0, 0],
        [0, 0, 0],
        [0, 0.5, 0],
      ],
      segments: [2, 2],
      labels: [
        [0, "GAMMA"],
        [1, "X"],
        [2, "GAMMA"],
        [3, "Y"],
      ],
      frequencyTHz: [
        [0, 0, 0],
        [-2, 3, 4],
        [0, 0, 0],
        [1, 2, 3],
      ],
    },
  });
  assert.deepEqual(d.m.seg, [
    [0, 2],
    [2, 4],
  ]);
  assert.equal(d.m.freq[3], -2);
  assert.equal(d.m.vectors, false);
  assert.deepEqual(d.m.q[1], [0.5, 0, 0]);
  assert.equal(d.m.nb, 3);
});
