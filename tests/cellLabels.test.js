import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import init, { analyze_cell } from "@spglib/moyo-wasm";
import { decode, parseJson } from "../src/data.js";
import {
  analyzeInput,
  cellLabel,
  parameters,
  conciseCell,
  conciseAngles,
} from "../src/symmetry.js";

await init({
  module_or_path: readFileSync(
    "node_modules/@spglib/moyo-wasm/moyo_wasm_bg.wasm",
  ),
});

test("GaAs labels and metrics follow the displayed basis", async () => {
  const { m } = await parseJson(
    JSON.parse(decode(readFileSync("public/data/phonix-gaas.json.gz"))),
  );
  const result = analyzeInput(analyze_cell, m);
  assert.equal(result.primitiveSites, 2);
  assert.equal(result.sites, 8);
  assert.equal(cellLabel(result), "Primitive cell");
  assert.equal(conciseCell(parameters(m.lattice)), "a = b = c = 3.9993 Å");
  assert.equal(
    conciseAngles(parameters(m.lattice)),
    "α = 60° · β = 60° · γ = 60°",
  );
  const conventional = parameters(result.display.lattice);
  assert.equal(cellLabel(result, true), "Conventional cell");
  assert.equal(conciseCell(conventional), "a = b = c = 5.6559 Å");
  assert.equal(conciseAngles(conventional), "α = 90° · β = 90° · γ = 90°");
  const reread = analyzeInput(analyze_cell, result.display);
  assert.equal(cellLabel(reread), "Conventional cell");
});

test("Moyo distinguishes body-centered conventional axes and sheared or doubled supercells", () => {
  const sample = (a, b, second) =>
    analyzeInput(analyze_cell, {
      lattice: [a, b, [0, 0, 4]],
      types: ["Fe", "Fe"],
      pos: [[0, 0, 0], second],
    });
  const original = sample([4, 0, 0], [0, 4, 0], [0.5, 0.5, 0.5]);
  assert.equal(cellLabel(original), "Conventional cell");
  const shear = sample([4, 0, 0], [4, 4, 0], [0, 0.5, 0.5]);
  assert.equal(shear.number, original.number);
  assert.equal(shear.originalSites, shear.sites);
  assert.equal(cellLabel(shear), "Supercell");
  assert.equal(cellLabel(shear, true), "Conventional cell");
  const doubled = sample([8, 0, 0], [0, 4, 0], [0.5, 0, 0]);
  assert.equal(cellLabel(doubled), "Supercell");
  assert.equal(cellLabel(doubled, true), "");
});

test("Unknown symmetry has no cell label and all three distinct lengths use equals signs", () => {
  assert.equal(cellLabel(null), "");
  assert.equal(cellLabel(undefined), "");
  assert.equal(cellLabel({ sites: 2, originalSites: 2 }), "");
  assert.equal(
    conciseCell({ lengths: [2, 3, 4] }),
    "a = 2.0000 · b = 3.0000 · c = 4.0000 Å",
  );
  assert.equal(
    conciseAngles({ angles: [90, 89.1236, 120] }),
    "α = 90° · β = 89.124° · γ = 120°",
  );
});
