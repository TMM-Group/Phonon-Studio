// Validate the same objects consumed by the application, including its label parser.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import assert from "node:assert/strict";
import { parseJson } from "../src/data.js";
import { mergeExpanded, feeds } from "../src/expandedCatalog.js";

const root = process.argv[2] ?? "dist/data/expanded";
const read = (file) => JSON.parse(gunzipSync(readFileSync(join(root, file))));
const names = readdirSync(root);
const index = feeds
  .filter(([, branch]) => names.includes(branch + ".json.gz"))
  .map(([source, branch]) => [source, branch, read(branch + ".json.gz")]);
const all = mergeExpanded(index);
for (const source of ["MP40", "MPH"]) {
  const rows = all.filter((r) => r.source === source);
  const available = rows.filter((r) => r.url);
  const local = rows.filter((r) => r.local);
  for (const r of local) {
    const { m } = await parseJson(read(source + "/" + r.id + ".json.gz"));
    assert.equal(m.nb, m.types.length * 3, r.id);
    assert.ok(m.labels.length >= 2, r.id);
    assert.equal(m.vectors, false, r.id);
    const minimum = m.freq.reduce((a, b) => Math.min(a, b), Infinity);
    assert.ok(Math.abs(minimum - r.minimum) < 1e-7, r.id);
    if (source === "MP40")
      assert.equal(m.labels.length, 2 * m.seg.length, r.id);
    if (r.id === "945184" && source === "MPH") {
      assert.equal(m.pathLabelSource, "Setyawan–Curtarolo (MCL)");
      assert.equal(m.q.length, 1111);
      assert.equal(m.nb, 24);
    }
    if (source === "MP40" && ["55", "69"].includes(r.id))
      assert.equal(m.nb, r.id === "55" ? 3 : 12, r.id);
    if (["55", "69", "945184", "1094108"].includes(r.id))
      console.log(
        source,
        r.id,
        r.formula,
        m.q.length,
        "q points,",
        m.nb,
        "branches,",
        minimum,
        "THz",
      );
  }
  console.log(
    source,
    rows.length,
    "indexed,",
    available.length,
    "with bands,",
    local.length,
    "local spectra validated",
  );
}
