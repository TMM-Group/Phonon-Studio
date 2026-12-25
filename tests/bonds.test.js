import { test } from "node:test";
import assert from "node:assert/strict";
import { geometry } from "../src/crystal.js";
import { withPolyhedra } from "../src/polyhedra.js";
import { bondTable } from "../src/bonds.js";

const cell = {
  lattice: [
    [4, 0, 0],
    [0, 4, 0],
    [0, 0, 4],
  ],
  types: ["Ba", "Ti", "O", "O", "O"],
  pos: [
    [0, 0, 0],
    [0.5, 0.5, 0.5],
    [0.5, 0.5, 0],
    [0, 0.5, 0.5],
    [0.5, 0, 0.5],
  ],
};
const repeats = [2, 2, 2];
const pair = (g, key) => g.pairs.find((p) => p.key === key);
test("BaTiO3 pairs use equilibrium distances, shared directions and inclusive limits", () => {
  const base = geometry(cell, repeats);
  assert.equal(base.pairs.length, 6);
  assert.deepEqual(
    base.pairs.map((x) => x.count),
    [27, 54, 36, 12, 0, 0],
  );
  const only = Object.fromEntries(
    base.pairs.map((r) => [r.key, { enabled: r.key === "O-Ti" }]),
  );
  const scan = (min, max) =>
    geometry(cell, repeats, 1.15, { ...only, "O-Ti": { min, max } });
  assert.equal(scan(0, 1.99).bonds.length, 0);
  assert.equal(scan(2, 2).bonds.length, 72);
  assert.equal(scan(2.01, 3).bonds.length, 0);
  assert.equal(pair(scan(2, 2), "Ba-Ba").nearest, 4);
  const reverse = {
    ...cell,
    types: cell.types.toReversed(),
    pos: cell.pos.toReversed(),
  };
  assert.equal(geometry(reverse, repeats, 0.75, only).bonds.length, 0);
  assert.equal(geometry(reverse, repeats, 1.15, only).bonds.length, 72);
  assert.equal(
    geometry(cell, repeats, 1.15, { ...only, "O-Ti": { enabled: false } }).bonds
      .length,
    0,
  );
  assert.equal(
    pair(geometry(cell, repeats, 1.15, { "Ti-Ti": { max: 4 } }), "Ti-Ti").count,
    12,
  );
});
test("Custom distances can reach farther than the widest automatic search bin", () => {
  const m = { lattice: cell.lattice, types: ["C"], pos: [[0, 0, 0]] };
  const g = geometry(m, [6, 1, 1], 1, { "C-C": { min: 12, max: 12 } });
  assert.deepEqual([...g.bonds], [3, 0, 4, 1, 5, 2]);
  assert.equal(g.pairs[0].nearest, 4);
  const t = bondTable(["O", "Ti"], ["O", "Ti"], 1.5, {
    "O-Ti": { max: 2.001 },
  });
  assert.equal(t.matrix[0][1], t.matrix[1][0]);
  assert.equal(t.matrix[0][1].max, 2.001);
});
test("Periodic octahedra keep every face when a pair is hidden or outside its range", () => {
  const base = geometry(cell, repeats);
  const scan = (rule) =>
    withPolyhedra(base, cell, "Ti", 1.18, { "O-Ti": rule }).poly;
  const hidden = scan({ enabled: false }),
    full = scan({ min: 2, max: 2 });
  assert.equal(full.fit.bonds.length, 96);
  assert.equal(pair(full.fit, "O-Ti").count, 48);
  assert.equal(hidden.fit.bonds.length, 0);
  assert.equal(scan({ max: 1.99 }).fit.bonds.length, 0);
  assert.deepEqual(hidden.faces, full.faces);
  assert.deepEqual(hidden.fit.atoms, full.fit.atoms);
  assert.equal(base.bonds.length, 258);
});
test("An oversized contact list gives a warning instead of a truncated figure", () => {
  const m = { lattice: cell.lattice, types: ["C"], pos: [[0, 0, 0]] };
  const g = geometry(m, [10, 10, 8], 1, { "C-C": { max: 100 } });
  assert.match(g.bondWarning, /Too many contacts/);
  assert.equal(g.bonds.length, 0);
  assert.equal(g.pairs[0].count, 0);
});
