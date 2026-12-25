import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { gzipSync, gunzipSync } from "node:zlib";
import { unpack } from "../src/packedBands.js";
import { parseJson } from "../src/data.js";

test("PSB1 preserves repeated distances, signed frequencies and literal float64 values", async (t) => {
  const sample = {
    archiveBands: {
      x: [0, 0.1, 0.350004, 0.350004, 0.45545454545454545, 1],
      labels: [
        [0, "Γ"],
        [2, "U"],
        [3, "K"],
        [5, "X"],
      ],
      frequencies: [
        [1.097373e-10, -1.097373e-10, 0],
        [-123.4456, 101.446, 1.12345678],
        [0.0001656432, 117.123, 1024.521],
        [-0.00012123, 167.3, 1024.521],
        [1.234567891234567, -8.789654e8, 22.313],
        [Number.MIN_VALUE, -22.123, 0],
      ],
    },
    cell: {
      types: ["Si"],
      pos: [[0, 0, 0]],
      lattice: [
        [3, 0, 0],
        [0, 3, 0],
        [0, 0, 3],
      ],
    },
  };
  assert.deepEqual(unpack(gzipSync(JSON.stringify(sample))), sample);
  const result = spawnSync(
    process.platform === "win32" ? "python" : "python3",
    [
      "-B",
      "-c",
      'import json,sys; from scripts.pack_bands import pack; record=json.load(sys.stdin); record["archiveBands"]["frequencies"][0][2]=-0.0; sys.stdout.buffer.write(pack(record))',
    ],
    { input: JSON.stringify(sample) },
  );
  if (result.error?.code === "ENOENT")
    return t.skip("Python is required for the cross-language check.");
  assert.equal(result.status, 0, result.stderr?.toString());
  const restored = unpack(result.stdout);
  sample.archiveBands.frequencies[0][2] = -0;
  assert.deepEqual(restored, sample);
  const { m } = await parseJson(restored);
  assert.deepEqual(m.seg, [
    [0, 3],
    [3, 6],
  ]);
  assert.equal(m.nb, 3);
  const bytes = gunzipSync(result.stdout);
  assert.throws(() => unpack(gzipSync(bytes.subarray(0, -1))));
  assert.throws(() =>
    unpack(gzipSync(Buffer.concat([bytes, Buffer.from([1])]))),
  );
  bytes[3] = 50;
  assert.throws(() => unpack(gzipSync(bytes)));
});
