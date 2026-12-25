import { test } from "node:test";
import assert from "node:assert/strict";
import { arrowPath, bestPhase } from "../src/figure.js";
import { buildMode } from "../src/frozen.js";
import { geometry } from "../src/crystal.js";
const axes = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
test("Auto phase maximizes visible displacement in the same convention as the scan", () => {
  const m = {
    lattice: axes.map((r) => r.map((a) => 5 * a)),
    types: ["Ba"],
    pos: [[0, 0, 0]],
    vectors: true,
  };
  const g = geometry(m, [1, 1, 1], 0);
  const mode = { q: [0, 0, 0], vector: [1, 0, 0, 1, 0, 5] };
  const phase = bestPhase(g, axes, mode);
  assert.equal(phase, 315);
  const [x, , z] = buildMode(m, mode.q, mode.vector, phase).atoms[0].dir;
  assert.ok(Math.abs(x / z - 0.4) < 1e-7);
  assert.equal(
    bestPhase(g, axes, { ...mode, vector: [0, 0, 0, 1, 0, 0] }),
    270,
  );
});
test("Arrow path preserves tip coordinates and omits zero projections", () => {
  assert.equal(arrowPath(23, 14, 0, 0, 10), null);
  assert.match(arrowPath(23, 14, -4, 3, 10), /L19\.00 17\.00L/);
});
