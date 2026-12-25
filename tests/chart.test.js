import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import { decode, frequencyCSV, parseJson, table } from "../src/data.js";

test("CSV preserves GaAs branch frequencies and all six path segments", async () => {
  const data = decode(readFileSync("public/data/phonix-gaas.json.gz"));
  const { m } = await parseJson(JSON.parse(data));
  const csv = frequencyCSV(m);
  const restored = table(csv, "bands.csv").m;
  assert.equal(m.seg.length, 6);
  assert.deepEqual(restored.seg, m.seg);
  assert.deepEqual(restored.x, m.x);
  assert.deepEqual(restored.freq, m.freq);
  assert.equal(restored.nb, m.nb);
  assert.equal(restored.pathOnly, true);
});

test("Explicit CSV segments survive distinct distances and older tables split repeated distances", () => {
  const csv = "distance,band_1_THz,segment\n0,-2,1\n1,3,1\n2,4,2\n3,5,2";
  const { m } = table(csv, "bands.csv");
  assert.deepEqual(m.seg, [
    [0, 2],
    [2, 4],
  ]);
  assert.deepEqual([...m.freq], [-2, 3, 4, 5]);
  assert.deepEqual(
    table("distance,f\n0,-2\n1,3\n1,4\n3,5", "old.csv").m.seg,
    m.seg,
  );
  assert.throws(() => table(csv.replace("4,2", "4,2.5"), "bad.csv"));
  assert.throws(() => table(csv.replace("4,2", "4"), "bad.csv"));
});

test("Both print widths keep close and coincident symmetry labels inside the figure", async () => {
  const vite = await createServer({
    configFile: false,
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  try {
    const { Plot, Chart } = await vite.ssrLoadModule("/src/Chart.jsx");
    const { m } = table("0,-2,0,1\n0.98,1,2,3\n0.98,3,4,5\n1,2,3,4", "x.csv");
    m.labels = [
      [0, "Γ"],
      [1, "M"],
      [2, "H"],
      [3, "X"],
    ];
    for (const [width, height, fonts] of [
      [720, 505, 22],
      [1000, 595, 17],
    ]) {
      const svg = renderToStaticMarkup(
        createElement(Plot, {
          m,
          unit: "THz",
          print: true,
          width,
          height,
          fonts,
        }),
      );
      const y = (name) =>
        Number(
          svg.match(
            new RegExp('<text [^>]*y="([0-9.]+)"[^>]*>' + name + "</text>"),
          )?.[1],
        );
      const pairY = y("M\\|H");
      assert.ok(pairY > 0 && pairY < height);
      assert.ok(y("X") > 0 && y("X") < height);
      assert.ok(Math.abs(pairY - y("X")) >= fonts);
    }
    const html = renderToStaticMarkup(createElement(Chart, { m, unit: "THz" }));
    assert.match(html, /<button[^>]*disabled[^>]*aria-pressed="true"/);
    assert.match(html, /Branches 1–3/);
    assert.doesNotMatch(html, /Acoustic|Optical/);
  } finally {
    await vite.close();
  }
});
