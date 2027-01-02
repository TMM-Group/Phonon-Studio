import test from "node:test";
import assert from "node:assert/strict";
import {
  arrowPath,
  hiddenFraction,
  phaseDegrees,
} from "../src/displacement.js";

test("export phase reproduces the sampled real and imaginary components", () => {
  for (const time of [0, Math.PI / 2, 0.0187, 17.1234, -0.813]) {
    const phase = phaseDegrees(time);
    assert.ok(phase >= 0 && phase < 360);
    const theta = (phase * Math.PI) / 180;
    const exported = 0.7 * Math.cos(theta) - 0.4 * Math.sin(theta);
    assert.ok(
      Math.abs(exported - (0.7 * Math.cos(time) + 0.4 * Math.sin(time))) <
        1e-12,
    );
  }
});

test("partial and fully hidden vectors respect the depth of the parent atom", () => {
  assert.equal(hiddenFraction(3, 4, -12, 4), 4 / 5);
  assert.equal(hiddenFraction(3, 4, 12, 4), 4 / 13);
  assert.equal(hiddenFraction(3, 4, 0, 6), 1);
  assert.equal(arrowPath(5, 5, 0, 0, 1), null);
  assert.equal(arrowPath(5, 5, 1, 0, 1, 1), null);
  const full = arrowPath(5, 5, 10, 0, 1);
  assert.match(full, /^M5\.00 /);
  const tip = arrowPath(5, 5, 10, 0, 1, 0.8);
  assert.match(tip, /^M13\.00 .*L15\.00 5\.00L13\.00 /);
});
