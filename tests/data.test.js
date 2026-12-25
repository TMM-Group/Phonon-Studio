import "../scripts/unbundle.mjs";
import { unpack } from "../src/packedBands.js";
import { parameters } from "../src/symmetry.js";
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

test("Each Phonix row has a formula and unique archive matches retain their volume setting", async () => {
  const index = json("phonix"),
    info = json("phonix-info");
  assert.equal(index.length, 28094);
  for (const [id] of index) {
    const [formula] = info[id];
    assert.match(formula, /^[A-Z]/, id);
    assert.doesNotMatch(formula, /^mp-/i, id);
  }
  assert.equal(info["25"][1], "25-2");
  assert.equal(info["25-volrelax"][1], "25");
  assert.equal(info["19"][1], "19");
  assert.equal(info["19-volrelax"][1], "19-2");
  // The DOS key from the summary must never select the tar file.
  const verified = json("archive-index");
  assert.equal(Object.keys(verified).length, 626);
  for (const [id, key] of Object.entries({
    19: "19-2",
    "19-volrelax": "19",
    25: "25",
    "25-volrelax": "25-2",
    149: "149-2",
    "149-volrelax": "149",
  }))
    assert.equal(verified[id][0], key);
  assert.equal(verified["2392"][0], "2392-2");
  assert.ok(!Object.values(verified).some((row) => row[0] === "2392"));
  for (const id of Object.keys(verified)) {
    const j = unpack(read("public/data/archive/" + id + ".psb"));
    const { m } = await parseJson(j);
    assert.equal(m.nb, 3 * m.types.length, id);
    assert.equal(m.vectors, false);
    assert.ok(m.pathOnly && m.labels.length >= 2, id);
    assert.ok(m.freq.every(Number.isFinite), id);
    assert.equal(
      verified[id][3],
      Math.min(...j.archiveBands.frequencies.map((row) => Math.min(...row))),
    );
    if (id === "7") {
      assert.equal(m.nb, 18);
      assert.equal(m.q.length, 280);
    }
    if (id === "1300570") {
      assert.deepEqual(verified[id].slice(0, 3), ["1300570", 80, "kappa"]);
      assert.equal(m.nb, 36);
      assert.equal(m.q.length, 418);
      assert.deepEqual(m.types, ["Ba", "Ba", "W", "W", ...Array(8).fill("O")]);
    }
    if (id === "1022") {
      assert.equal(m.nb, 9);
      assert.equal(m.q.length, 353);
    }
    if (id === "149" || id === "149-volrelax")
      assert.ok(
        Math.abs(
          parameters(m.lattice).volume - (id === "149" ? 40.12695 : 40.1657),
        ) < 1e-5,
      );
  }
  let count = 0;
  for (let n = 0; n < 32; n++) {
    const shard = json("dos/" + n);
    for (const [id, [start, step, dos]] of Object.entries(shard)) {
      assert.ok(info[id][1] && parseInt(id) % 32 === n, id);
      assert.ok(
        Number.isFinite(start) &&
          step > 0 &&
          dos.length > 1 &&
          dos.every(Number.isFinite),
        id,
      );
      count++;
    }
  }
  assert.equal(count, 22071);
  assert.equal(count, Object.values(info).filter((row) => row[1]).length);
});

test("Every selectable ML crystal reproduces reference Phonopy frequencies", async () => {
  const { models } = await import("../src/potentials.js");
  for (const [model, config] of Object.entries(models)) {
    for (const name of config.examples || []) {
      const file = "models/" + model + "-" + name;
      const j = json(file);
      assert.equal(j.model, model);
      assert.equal(j.formula, name);
      assert.deepEqual(j.strains, [-3, -2, -1, 0, 1, 2, 3]);
      await assert.rejects(parseJson(j, 0.5));
      for (const [i, strain] of j.strains.entries()) {
        const { m, get } = await parseJson(j, strain);
        assert.ok((await get(1, 2)).every(Number.isFinite), file);
        assert.ok(m.freq.every(Number.isFinite));
        for (const [sample, k] of [0, 13, 25, 42, m.q.length - 1].entries()) {
          const target = j.check_frequencies[i][sample];
          assert.equal(target.length, m.nb);
          target.forEach((value, branch) => {
            assert.ok(
              Math.abs(value - m.freq[k * m.nb + branch]) < 0.001,
              file + " at " + strain + "%, q index " + k,
            );
          });
        }
      }
    }
  }
});

test("Space-group metadata spans every source and flags ambiguous Phonix matches", async () => {
  const { groupAt, symbol } = await import("../src/symmetry.js");
  const groups = json("symmetry");
  groups.nims = new Set(groups.nims);
  assert.equal(Object.keys(groups.DB).length, 9970);
  assert.equal(Object.keys(groups.MP).length, 1513);
  assert.equal(symbol(186), "P6₃mc");
  assert.equal(groupAt(groups, "PX", "2534").number, 216);
  assert.equal(groupAt(groups, "DB", "149").number, 227);
  assert.equal(groupAt(groups, "MP", "5020").number, 160);
  assert.deepEqual(groupAt(groups, "PX", "851118").options, [6, 66]);
  const ids = [
    ...json("index"),
    ...json("phonix").map(([id]) => [id, "", "PX"]),
  ];
  for (const [id, , src] of ids) {
    const g = groupAt(groups, src, id);
    assert.ok(g, src + id);
    for (const n of g.options || [g.number])
      assert.ok(n >= 1 && n <= 230, src + id);
  }
});
test("Symmetry and conventional metrics from the loaded cell, independent of catalog", async () => {
  const { analyzeInput, parameters } = await import("../src/symmetry.js");
  const { default: init, analyze_cell } = await import("@spglib/moyo-wasm");
  await init({
    module_or_path: read("node_modules/@spglib/moyo-wasm/moyo_wasm_bg.wasm"),
  });
  const { m } = await parseJson(json("phonix-gaas"));
  const cell = unpack(read("public/data/archive/1300570.psb")).cell;
  assert.equal(analyzeInput(analyze_cell, cell).number, 88);
  assert.equal(
    analyzeInput((s, _, setting) => analyze_cell(s, 1e-5, setting), cell)
      .number,
    80,
  );
  const g = analyzeInput(analyze_cell, m);
  assert.equal(g.number, 216);
  assert.equal(g.sites, 8);
  assert.ok(Math.abs(g.conventional.lengths[0] - 5.655902) < 0.00001);
  assert.ok(Math.abs(parameters(m.lattice).angles[2] - 60) < 0.00001);
  assert.ok(
    Math.abs(parameters(m.lattice).volume * 4 - g.conventional.volume) <
      0.00001,
  );
  const strained = await parseJson(json("models/nep89-KTaO3"), 2);
  const k = analyzeInput(analyze_cell, strained.m);
  assert.equal(k.number, 221);
  assert.ok(Math.abs(k.conventional.lengths[0] - 3.989 * 1.02) < 0.00001);
});
