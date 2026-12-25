import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync as read } from "node:fs";
import * as moyo from "@spglib/moyo-wasm";
import {
  factorGroup,
  bySites,
  analyzeSites,
  analyzeStructure,
  corundum,
  classifyMode,
} from "../src/activity.js";
import { parseJson, decode } from "../src/data.js";
await moyo.default({
  module_or_path: read("node_modules/@spglib/moyo-wasm/moyo_wasm_bg.wasm"),
});

const entries = (result, key) =>
  Object.fromEntries(
    result.rows.filter((r) => r[key]).map((r) => [r.label, r[key]]),
  );
const count = (rows, key) => rows.reduce((s, r) => s + r.dim * r[key], 0);
const modeFile = async (name) =>
  parseJson(JSON.parse(decode(read("public/data/" + name + ".json.gz"))), 0);

test("All 230 standard groups and 1,731 Wyckoff positions conserve 3N and have orthogonal real characters", () => {
  let sites = 0;
  const pointGroups = new Set();
  for (let n = 1; n <= 230; n++) {
    const g = factorGroup(moyo, n),
      table = moyo.wyckoff_positions(g.hall);
    pointGroups.add(g.pg);
    sites += table.length;
    const result = bySites(moyo, g, table);
    assert.equal(count(result.rows, "mechanical"), 3 * result.n);
    assert.equal(count(result.rows, "acoustic"), 3);
    assert.equal(count(result.rows, "optical"), 3 * result.n - 3);
    assert.equal(
      g.rows.reduce((s, row) => s + row.dim ** 2 / row.norm, 0),
      g.order,
    );
    const rots = Array.from(g.rotations.values());
    for (const a of g.rows) {
      for (const b of g.rows) {
        const dot = rots.reduce(
          (v, op) => v + op.chars[a.label] * op.chars[b.label],
          0,
        );
        assert.equal(
          dot,
          a === b ? g.order * a.norm : 0,
          n + " " + a.label + " " + b.label,
        );
      }
      assert.equal(Boolean(a.acoustic), Boolean(a.components.ir.length));
      if (a.components.ir.length) assert.ok(a.components.hyper.length);
      if (a.label.endsWith("g"))
        assert.ok(!a.components.ir.length && !a.components.hyper.length);
      if (a.label.endsWith("u")) assert.ok(!a.components.raman.length);
    }
  }
  assert.equal(sites, 1731);
  assert.equal(pointGroups.size, 32);
});

test("Corundum agrees with the Bilbao SAM example both from Al 12c, O 18e and from all 30 conventional-cell positions", () => {
  const conventional = corundum(moyo);
  assert.equal(conventional.types.length, 30);
  const fromStructure = analyzeStructure(moyo, conventional, 0.001, true);
  assert.equal(fromStructure.operators, undefined);
  for (const r of [fromStructure, analyzeSites(moyo, 167, "Al 12c\nO 18e")]) {
    assert.equal(r.number, 167);
    assert.equal(r.name, "D3d");
    assert.equal(r.n, 10);
    assert.deepEqual(entries(r, "mechanical"), {
      A1g: 2,
      A1u: 2,
      A2g: 3,
      A2u: 3,
      Eu: 5,
      Eg: 5,
    });
    assert.deepEqual(entries(r, "acoustic"), { A2u: 1, Eu: 1 });
    assert.deepEqual(entries(r, "optical"), {
      A1g: 2,
      A1u: 2,
      A2g: 3,
      A2u: 2,
      Eu: 4,
      Eg: 5,
    });
    assert.deepEqual(entries(r, "ir"), { A2u: 2, Eu: 4 });
    assert.deepEqual(entries(r, "raman"), { A1g: 2, Eg: 5 });
    assert.deepEqual(entries(r, "hyper"), { A1u: 2, A2u: 2, Eu: 4 });
    assert.deepEqual(entries(r, "silent"), { A2g: 3 });
    assert.deepEqual(r.rows.find((row) => row.label === "A2u").components.ir, [
      "z",
    ]);
    assert.deepEqual(r.rows.find((row) => row.label === "Eu").components.ir, [
      "x",
      "y",
    ]);
    assert.deepEqual(
      r.rows.find((row) => row.label === "A1g").components.raman,
      ["xx", "yy", "zz"],
    );
    assert.deepEqual(
      r.orbits.map((o) => o.wp),
      ["12c", "18e"],
    );
    assert.deepEqual(
      r.orbits.map((o) => o.counts),
      [
        [1, 1, 1, 1, 2, 2],
        [1, 1, 2, 2, 3, 3],
      ],
    );
  }
});
test("Standard axis conventions reproduce D3h polar axes and the wurtzite optical modes", () => {
  const d = factorGroup(moyo, 187);
  assert.deepEqual(d.rows.find((r) => r.label === "A2″").components.ir, ["z"]);
  assert.deepEqual(d.rows.find((r) => r.label === "E′").components.ir, [
    "x",
    "y",
  ]);
  const w = analyzeSites(moyo, 186, "Ga 2b\nN 2b");
  assert.deepEqual(entries(w, "optical"), { A1: 1, B1: 2, E1: 1, E2: 2 });
  assert.deepEqual(entries(w, "raman"), { A1: 1, E1: 1, E2: 2 });
});
test("AB graphite uses the layer-breathing B2g convention", () => {
  // Reich & Thomsen, Raman spectroscopy of graphite (2004), Eq. 2.2.
  const g = analyzeSites(moyo, 194, "C 2b\nC 2c");
  assert.deepEqual(entries(g, "mechanical"), {
    A2u: 2,
    B2g: 2,
    E1u: 2,
    E2g: 2,
  });
  assert.deepEqual(entries(g, "raman"), { E2g: 2 });
});
test("Wyckoff validation rejects impossible multiplicities and duplicate fixed sites", () => {
  assert.throws(() => analyzeSites(moyo, 231, "O 1a"));
  assert.throws(() => analyzeSites(moyo, 167, "Al 12e"));
  assert.throws(() => analyzeSites(moyo, 221, "Ti 1a\nBa 1a"));
  assert.throws(() => analyzeSites(moyo, 167, "O 0e"));
});
test("Γ projector separates translations, optical irreps and mixed modes, including imaginary modes in BaTiO3", async () => {
  for (const [name, label, expected] of [
    ["phonix-gaas", "T2", ["ir", "raman", "hyper"]],
    ["si", "T2g", ["raman"]],
    ["models/chgnet-NaCl", "T1u", ["ir", "hyper"]],
  ]) {
    const { m, get } = await modeFile(name);
    const g = analyzeStructure(moyo, m, 0.001, true);
    const i = m.q.findIndex((q) => Math.hypot(...q) < 1e-7);
    assert.equal(classifyMode(g, await get(i, 0)).translation, true);
    const r = classifyMode(g, await get(i, 4));
    assert.equal(r.label, label);
    assert.deepEqual(r.active, expected);
    assert.ok(r.weight > 0.9999);
  }
  const { m, get } = await modeFile("models/chgnet-BaTiO3");
  const g = analyzeStructure(moyo, m, 0.001, true);
  const i = m.q.findIndex((q) => Math.hypot(...q) < 1e-7);
  assert.ok(m.freq[i * m.nb] < 0);
  const soft = await get(i, 0),
    other = await get(i, 9);
  assert.equal(classifyMode(g, soft).label, "T1u");
  assert.equal(classifyMode(g, other).label, "T2u");
  assert.equal(
    classifyMode(
      g,
      soft.map((v, j) => v + other[j]),
    ).mixed,
    true,
  );
  assert.equal(classifyMode(g, await get(i, 3)).translation, true);
});
