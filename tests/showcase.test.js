import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decode, parseJson } from "../src/data.js";
import { gaasGammaIndex } from "../src/showcase.js";
import { featured, record } from "../src/catalog.js";

test("GaAs README optical mode selects K–Γ, not Γ–L, and has [110] displacement", async () => {
  const j = JSON.parse(decode(readFileSync("public/data/phonix-gaas.json.gz")));
  const d = await parseJson(j, undefined, undefined, [69.723, 74.9216]);
  const source = record(featured[0]);
  const i = gaasGammaIndex(d.m, source);
  assert.equal(i, 97);
  assert.ok(d.m.seg.some(([start, end]) => start === 52 && end - 1 === i));
  assert.deepEqual(d.m.q[i], d.m.q[i + 1]);
  assert.ok(Math.abs(d.m.freq[i * 6 + 5] - 8.07551364) < 1e-6);
  const [x, y, z, ix, iy, iz, ax, ay, az] = await d.get(i, 5);
  assert.ok(Math.abs(x) > 0.6);
  assert.ok(Math.abs(x - y) < 1e-6);
  assert.ok(Math.abs(z) + Math.abs(ix) + Math.abs(iy) + Math.abs(iz) < 1e-6);
  assert.ok(x * ax < 0 && y * ay < 0 && Math.abs(az) < 1e-6);
  // The wrong Γ row has the same frequency but a nonzero z component.
  assert.ok(Math.abs((await d.get(i + 1, 5))[2]) > 0.5);
  assert.equal(gaasGammaIndex(d.m, { ...source, source: "MP" }), -1);
  assert.equal(gaasGammaIndex({ ...d.m, seg: [[0, d.m.q.length]] }, source), -1);
});
