import { readFileSync, mkdirSync, writeFileSync, readdirSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { unzipSync } from "fflate";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

// Source ZIPs group small files for version control only. Browsers request
// one independently compressed material from the published site.
const root = fileURLToPath(new URL("../", import.meta.url));
const folder = join(root, "datasets/phonix");
const data = join(root, "public/data");
const items = JSON.parse(
  gunzipSync(readFileSync(join(data, "archive-index.json.gz"))),
);
const dest = join(data, "archive");
mkdirSync(dest, { recursive: true });
const missing = new Set(Object.keys(items));
for (const file of readdirSync(folder).filter((x) => x.endsWith(".zip"))) {
  for (const [key, bytes] of Object.entries(
    unzipSync(readFileSync(join(folder, file))),
  )) {
    const id = /^(\d+(?:-volrelax)?)\.px\.gz$/.exec(key)?.[1];
    const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 16);
    if (!missing.delete(id) || items[id][4] !== hash)
      throw Error("Inconsistent archive " + key);
    writeFileSync(join(dest, id + ".psb"), bytes);
  }
}
if (missing.size) throw Error("Incomplete Phonix seed");
