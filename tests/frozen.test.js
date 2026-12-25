import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { strFromU8, unzipSync } from "fflate";
import {
  buildMode,
  checkScan,
  lowestImaginary,
  period,
  scanGrid,
  scanZip,
  readEnergies,
  supercell,
} from "../src/frozen.js";
import { cart, packed, parseJson } from "../src/data.js";
import examples, { matchesReference } from "../src/frozenExamples.js";

const crystal = {
  vectors: true,
  types: ["Si", "C", "Si"],
  lattice: [
    [4, 0, 0],
    [1, 3, 0],
    [1, 2, 4],
  ],
  pos: [
    [0, 0, 0],
    [0.25, 0.25, 0.25],
    [0.5, 0.5, 0.5],
  ],
};
const vector = new Float32Array([
  1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0.3, 0, 0, 0,
]);
const close = (a, b, eps = 1e-9) =>
  assert.ok(Math.abs(a - b) < eps, a + " != " + b);

test("A frozen scan uses a periodic, real displacement and the full complex basis", () => {
  const q = [-0.25, 0, 0];
  const mode = buildMode(crystal, q, vector);
  assert.deepEqual(mode.repeats, [4, 1, 1]);
  assert.deepEqual(mode.counts, [8, 4]);
  assert.deepEqual(mode.symbols, ["Si", "C"]);
  close(mode.atoms[0].dir[0], 1);
  close(mode.atoms[2].dir[0], 0);
  close(mode.atoms[4].dir[0], -1);
  close(mode.atoms[9].dir[1], 1);
  close(mode.atoms[11].dir[1], -1);
  for (const atom of mode.atoms) {
    cart(atom.delta, mode.lattice).forEach((v, k) => close(v, atom.dir[k]));
    const r = cart(atom.p, mode.lattice);
    const input = cart(
      crystal.pos[atom.site - 1].map((v, k) => v + atom.cell[k]),
      crystal.lattice,
    );
    r.forEach((v, k) => close(v, input[k]));
  }
  const left = buildMode(
    {
      ...crystal,
      lattice: [crystal.lattice[1], crystal.lattice[0], crystal.lattice[2]],
    },
    q,
    vector,
  );
  assert.equal(left.swap, true);
  left.atoms.forEach((a) =>
    cart(a.delta, left.lattice).forEach((v, k) => close(v, a.dir[k])),
  );
});

test("Phonopy mass and basis phase enter a frozen displacement exactly once", () => {
  const q = [0.5, 0, 0];
  const m = {
    ...crystal,
    types: ["Si", "C"],
    pos: [
      [0, 0, 0],
      [0.5, 0, 0],
    ],
  };
  const u = packed(
    [
      [
        [1, 0],
        [0, 0],
        [0, 0],
      ],
      [
        [0, -1],
        [0, 0],
        [0, 0],
      ],
    ],
    m,
    q,
    [4, 1],
  );
  const { atoms } = buildMode(m, q, u);
  [0.5, -0.5, 1, -1].forEach((v, i) => close(atoms[i].dir[0], v));
  assert.throws(() => buildMode(m, q, u, 90), /vanishes/);
  assert.throws(() => buildMode(m, q, u.slice(2)), /eigenvector/);
});
test("Frozen supercells reject irrational q, unmanageable scans and missing eigenvectors", () => {
  assert.equal(period(-1 / 3), 3);
  assert.equal(period(1), 1);
  assert.throws(() => supercell([Math.SQRT2, 0, 0], 5), /commensurate/);
  assert.throws(() => supercell([1 / 60, 1 / 60, 1 / 60], 5), /atoms/);
  assert.throws(
    () => checkScan({ ...crystal, vectors: false }, [0, 0, 0], 0, 1, 5, 0),
    /eigenvector/,
  );
  assert.throws(() => scanGrid(0, 0, 1));
  assert.throws(() => scanGrid(-1, 1, 0));
  assert.deepEqual(scanGrid(0, 1, 5), [0, 0.2, 0.4, 0.6, 0.8, 1]);
  const m = {
    ...crystal,
    nb: 2,
    q: [
      [0, 0, 0],
      [0.5, 0, 0],
      [Math.SQRT2, 0, 0],
    ],
    freq: [-0.0001, 0, 1, -2, -3, 4],
  };
  assert.deepEqual(lowestImaginary(m), { i: 1, b: 1 });
  assert.equal(lowestImaginary({ ...m, freq: [-0.0001, 0] }), null);
});
test("Signed endpoints yield opposite atomic displacements and a portable DFT ZIP", () => {
  const scan = scanZip({
    m: crystal,
    q: [0.5, 0, 0],
    vector,
    frequency: -1.2,
    selection: { i: 0, b: 1 },
    phase: 0,
    start: -0.1,
    end: 0.1,
    intervals: 2,
    citation: "source",
  });
  const files = unzipSync(scan);
  assert.equal(Object.keys(files).length, 10);
  const text = (k) => strFromU8(files[k]);
  const metadata = JSON.parse(text("mode.json"));
  assert.equal(metadata.branch, 2);
  assert.equal(metadata.atoms, 6);
  assert.deepEqual(metadata.amplitudes_A, [-0.1, 0, 0.1]);
  for (const [step, a] of metadata.amplitudes_A.entries()) {
    const folder = "step_00" + step;
    const lines = text(folder + "/POSCAR")
      .trim()
      .split("\n");
    assert.equal(lines[5], "Si C");
    assert.equal(lines[6], "4 2");
    assert.equal(lines.length, 14);
    const x = Number(lines[8].split(" ")[0]);
    close((x - Math.round(x)) * 8, a);
    assert.match(
      text(folder + "/structure.cif"),
      /_symmetry_Int_Tables_number 1/,
    );
  }
  assert.throws(
    () => readEnergies(text("scan.csv"), metadata.amplitudes_A),
    /energy/i,
  );
  const rows = readEnergies(
    "amplitude_A,energy_eV\n0,-1\n-0.1,-1.01\n0.1,-1.02",
    metadata.amplitudes_A,
  );
  assert.deepEqual(rows, [
    [-0.1, -1.01],
    [0, -1],
    [0.1, -1.02],
  ]);
  assert.throws(
    () =>
      readEnergies(
        "amplitude_A,energy_eV\n0,-1\n0,-1.01\n0.1,-1.02",
        metadata.amplitudes_A,
      ),
    /amplitudes/,
  );
});

test("Frozen BaTiO3 energy tables match the actual zero-strain displacement in each model", async () => {
  for (const [model, ref] of Object.entries(examples)) {
    const j = JSON.parse(
      gunzipSync(
        readFileSync("public/data/models/" + model + "-BaTiO3.json.gz"),
      ),
    );
    const { m, get } = await parseJson(j, 0);
    assert.deepEqual(lowestImaginary(m), { i: 0, b: 0 });
    close(m.freq[0], ref.frequency, 1e-6);
    const mode = buildMode(m, m.q[0], await get(0, 0), 0);
    assert.ok(matchesReference(mode, ref));
    mode.atoms[0].p[1] += 0.02;
    assert.ok(!matchesReference(mode, ref));
    assert.equal(ref.energy.length, 51);
    assert.ok(ref.energy.every(Number.isFinite));
    assert.ok(Math.min(...ref.energy.slice(0, 25)) < ref.energy[25]);
    assert.ok(Math.min(...ref.energy.slice(26)) < ref.energy[25]);
  }
});
