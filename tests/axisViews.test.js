import { test } from "node:test";
import assert from "node:assert/strict";
import { viewAlong, dragView } from "../src/axisViews.js";

const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const near = (x, y) =>
  assert.ok(Math.abs(x - y) < 1e-10, x + " differs from " + y);
const ortho = [
  [2, 0, 0],
  [0, 4, 0],
  [0, 0, 5],
];
const gaas = [
  [0, 2.82, 2.82],
  [2.82, 0, 2.82],
  [2.82, 2.82, 0],
];
const skew = [
  [4, 0.3, 0],
  [1, 3, 0.5],
  [-1, 2, 5],
];

function checkFrame(rot) {
  rot.forEach((u, i) =>
    rot.forEach((v, j) => near(dot(u, v), Number(i === j))),
  );
  const [[a, b, c], [d, e, f], [g, h, i]] = rot;
  near(a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g), 1);
}
test("Axis views follow the actual direct-lattice vectors", () => {
  for (const lattice of [ortho, gaas, skew]) {
    for (const [index, axis] of lattice.entries()) {
      const rot = viewAlong(lattice, index);
      checkFrame(rot);
      const [x, y, z] = rot;
      near(dot(x, axis), 0);
      near(dot(y, axis), 0);
      near(dot(z, axis), Math.hypot(...axis));
      if (index === 2) {
        near(dot(y, lattice[0]), 0);
        assert.ok(dot(x, lattice[0]) > 0);
        assert.ok(dot(y, lattice[1]) > 0);
      } else {
        near(dot(x, lattice[2]), 0);
        assert.ok(dot(y, lattice[2]) > 0);
      }
    }
  }
});
test("Dragging from an axial view stays continuous even at a pole", () => {
  for (const lattice of [ortho, gaas, skew]) {
    const start = viewAlong(lattice, 2);
    const moved = dragView(start, 0.009, 0.009);
    checkFrame(moved);
    assert.ok(dot(start[2], moved[2]) > 0.999);
    assert.ok(dot(start[2], moved[0]) > 0);
    assert.ok(dot(start[2], moved[1]) < 0);
    let frame = start;
    for (let i = 0; i < 2000; i++) frame = dragView(frame, 0.012, -0.006);
    checkFrame(frame);
  }
});
