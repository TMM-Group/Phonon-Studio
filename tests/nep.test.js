import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadNEP } from "../src/nep89.js";

const close = (actual, expected) =>
  assert.ok(
    Math.abs(actual - expected) < 1e-9,
    actual + " vs " + expected + " eV",
  );
const cube = (a) => [
  [a, 0, 0],
  [0, a, 0],
  [0, 0, a],
];
const fcc = (a) => [
  [0, a, a],
  [a, 0, a],
  [a, a, 0],
];
const pair = [
  [0, 0, 0],
  [0.25, 0.25, 0.25],
];

// C, one neuron, one basis function in each channel. Exercise the entire
// model reader without a network request or a copy of the NEP89 weights.
const toy = [
  "nep4_zbl 1 C",
  "zbl 1 2",
  "cutoff 6 5 274 158",
  "n_max 0 0",
  "basis_size 0 0",
  "l_max 4 2 1",
  "ANN 1 0",
  ...Array(7).fill(0.2),
  0.1,
  1.02,
  0.01,
  1,
  1,
  ...Array(7).fill(1),
].join("\n");

test("NEP4 dimer, angular invariants and both ZBL regions", () => {
  const { energy } = loadNEP(toy);
  const f = 1 / (4 * Math.PI);
  for (const [r, zbl] of [
    [0.5, 119.89993614485253],
    [1.5, 1.6867706955437738],
    [2.3, 0],
  ]) {
    // One neighbor: the addition theorem gives |Y_l|² = (2l+1)/4π.
    const g = (1 + Math.cos((Math.PI * r) / 5)) / 2;
    const radial = (1 + Math.cos((Math.PI * r) / 6)) / 2;
    const q =
      radial +
      24 * f * g * g -
      Math.sqrt(2 / 35) * (5 * f) ** 1.5 * g ** 3 +
      (7 / 15) * (3 * f * g * g) ** 2;
    const expected = zbl + 2 * (1.02 * Math.tanh(0.2 * q - 0.1) - 0.01);
    close(
      energy(
        cube(17),
        ["C", "C"],
        [
          [0, 0, 0],
          [0, r / 17, 0],
        ],
      ),
      expected,
    );
  }
});

test("Periodic self-images reproduce a repeated skew cell", () => {
  const { energy } = loadNEP(toy);
  const cell = [
    [3.6, 0, 0],
    [0.45, 3.3, -0.15],
    [0.3, 0.1, 3.4],
  ];
  const e = energy(cell, ["C"], [[0, 0, 0]]);
  close(
    energy(
      [cell[0].map((v) => 2 * v), cell[1], cell[2]],
      ["C", "C"],
      [
        [0, 0, 0],
        [-0.5, 0, 1],
      ],
    ),
    2 * e,
  );
});

test("Reject unsupported weights, bad cells, unknown elements and collisions", () => {
  assert.throws(() => loadNEP(toy.replace("4 2 1", "3 2 1")));
  assert.throws(() => loadNEP(toy.slice(0, -1)));
  const { energy } = loadNEP(toy);
  assert.throws(() => energy(cube(0), ["C"], [[0, 0, 0]]));
  assert.throws(() => energy(cube(4), ["Si"], [[0, 0, 0]]));
  assert.throws(() =>
    energy(
      cube(4),
      ["C", "C"],
      [
        [0, 0, 0],
        [1, 0, 0],
      ],
    ),
  );
});

// Calorine 4.1 / CPUNEP total energies for GPUMD v4.9 NEP89.
// Set NEP89_FILE to a local copy for this optional integration test.
test("NEP89 agrees with CPUNEP", { skip: !process.env.NEP89_FILE }, () => {
  const { energy } = loadNEP(readFileSync(process.env.NEP89_FILE, "utf8"));
  const bto = ["Ba", "Ti", "O", "O", "O"];
  close(
    energy(cube(4), bto, [
      [0, 0, 0],
      [0.5, 0.5, 0.5],
      [0.5, 0.5, 0],
      [0, 0.5, 0.5],
      [0.5, 0, 0.5],
    ]),
    -40.90082020549646,
  );
  close(energy(fcc(2.825), ["Ga", "As"], pair), -8.379272691480672);
  close(energy(fcc(1.7835), ["C", "C"], pair), -18.562738299387142);
  close(
    energy(
      [
        [4.02, 0.12, 0.15],
        [0.04, 3.94, -0.06],
        [-0.04, 0.27, 4.03],
      ],
      bto,
      [
        [0.005997538153971485, -0.038634101681591725, 0.011586702749905031],
        [0.5229816010635778, 0.5178336809594647, 0.5368620087048536],
        [0.4978806962012847, 0.4925122188343303, 0.002918767320964426],
        [-0.008899979805639705, 0.5427236596307221, 0.5238419941931964],
        [0.46394949965391924, -0.002528794194552919, 0.5120205996299884],
      ],
    ),
    -40.53181961396129,
  );
});

import { evaluateScan, readWeights } from "../src/nepScan.js";
import { parseJson, decode } from "../src/data.js";
import { period, lowestImaginary } from "../src/frozen.js";
import examples from "../src/frozenExamples.js";
test("Bundled GaAs translations have equal amplitudes after the mass correction", async () => {
  const j = JSON.parse(decode(readFileSync("public/data/phonix-gaas.json.gz")));
  const d = await parseJson(j, undefined, undefined, [69.723, 74.9216]);
  for (let b = 0; b < 3; b++) {
    const v = d.get(0, b);
    for (let k = 0; k < 6; k++) assert.ok(Math.abs(v[k] - v[k + 6]) < 0.001);
  }
  assert.equal(d.m.explicitVectors, false);
  assert.equal((await parseJson(j)).m.explicitVectors, true);
});
test("Autoselection avoids acoustic noise and recognizes a rounded 1/48", () => {
  assert.equal(
    lowestImaginary({
      nb: 1,
      types: ["Si"],
      vectors: true,
      q: [[0, 0, 0]],
      freq: [-0.0000417],
    }),
    null,
  );
  assert.equal(period(0.0208333), 48);
  assert.equal(period(0.02083331234), null);
});
test("Browser energy scan shares the ZIP structure and phase convention", async () => {
  const params = {
    m: { types: ["C"], pos: [[0, 0, 0]], lattice: cube(3.4), vectors: true },
    q: [0.5, 0, 0],
    vector: [0, 0, 0, 0, 0, 1],
    start: -0.1,
    end: 0.1,
    intervals: 2,
    phase: 90,
  };
  const positions = [];
  const rows = evaluateScan(
    {
      energy(l, t, p) {
        assert.deepEqual(l[0], [6.8, 0, 0]);
        positions.push(p);
        return -1;
      },
    },
    params,
  );
  assert.deepEqual(rows, [
    [-0.1, -1],
    [0, -1],
    [0.1, -1],
  ]);
  close(positions[0][0][2], 0.1 / 3.4);
  close(positions[0][1][2], 1 - 0.1 / 3.4);
  await assert.rejects(
    () => readWeights(new Blob(["wrong file"])),
    /unmodified NEP89/,
  );
});
test(
  "Browser NEP89 reproduces all 51 static BaTiO3 energies",
  { skip: !process.env.NEP89_FILE },
  async () => {
    const engine = loadNEP(
      await readWeights(new Blob([readFileSync(process.env.NEP89_FILE)])),
    );
    const j = JSON.parse(
      decode(readFileSync("public/data/models/nep89-BaTiO3.json.gz")),
    );
    const { m, get } = await parseJson(j, 0);
    const rows = evaluateScan(engine, {
      m,
      q: m.q[0],
      vector: await get(0, 0),
      start: -0.25,
      end: 0.25,
      intervals: 50,
      phase: 0,
    });
    rows.forEach(([, e], i) => close(e, examples.nep89.energy[i]));
  },
);
