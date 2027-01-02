import { test } from "node:test";
import assert from "node:assert/strict";
import { drawCompass } from "../src/latticeCompass.js";
import { viewAlong } from "../src/axisViews.js";

const cubic = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
const primitive = [
  [0, 2, 2],
  [2, 0, 2],
  [2, 2, 0],
];
const svg = (lattice, rot) =>
  drawCompass(null, lattice, rot, {
    x: 10,
    y: 300,
    size: 80,
    svg: true,
    light: true,
  });

test("Exported compass uses displayed direct axes and the same end-on marker as the viewer", () => {
  for (const lattice of [cubic, primitive]) {
    for (const [j, letter] of [..."abc"].entries()) {
      const axes = svg(lattice, viewAlong(lattice, j));
      assert.match(
        axes,
        /id="lattice-axes" transform="translate\(10 300\) scale\(0.5\)"/,
      );
      assert.equal(axes.match(/<path /g).length, 2);
      assert.equal(axes.match(/<text /g).length, 3);
      assert.ok(
        axes.includes(
          'x="80.00" y="80.00" fill="#ffffff">' + letter + "</text>",
        ),
      );
      assert.doesNotMatch(axes, /NaN|Infinity|button/);
    }
  }
  const straight = svg(cubic, cubic);
  assert.match(straight, /x="145.00" y="80.00"[^>]*>a</);
  assert.match(straight, /x="80.00" y="15.00"[^>]*>b</);
  const oblique = svg(primitive, cubic);
  assert.equal(oblique.match(/<path /g).length, 3);
  assert.notEqual(oblique, straight);
});
