// Catalog availability is derived from published data, never upstream totals.
// Versions and licenses are pinned to the specific released archives.
const root = "https://raw.githubusercontent.com/TMM-Group/Phonon-Studio/";
export const expandedSources = {
  MPH: {
    name: "MP Harmonic v1.1",
    total: 26413,
    method: "DFT",
    description: "First-principles harmonic phonons · pheasy force constants",
    url: "https://doi.org/10.5281/zenodo.20196565",
    citation:
      "H. Sahasrabuddhe et al., Materials Project Phonon v1.1, Zenodo (2026), DOI 10.5281/zenodo.20196565.",
  },
  MP40: {
    name: "PhononBench-MP40",
    total: 46899,
    method: "MLP",
    description: "MatterSim-v1.0.0-5M · finite displacements",
    url: "https://doi.org/10.57760/sciencedb.38735",
    citation:
      "Wen-Kao Li, PhononBench-MP40 V1, Science Data Bank, DOI 10.57760/sciencedb.38735; W.-K. Li, Z.-F. Gao and Z.-Y. Lu, Chin. Phys. B 35, 086301 (2026), DOI 10.1088/1674-1056/ae843f.",
  },
};
export const methods = {
  PX: "DFT",
  DB: "DFT",
  MP: "DFT",
  MPH: "DFT",
  MP40: "MLP",
  ML: "MLP",
  file: "Unspecified",
};
export const feeds = [
  ["MP40", "mp40-index"],
  ["MP40", "mp40-priority"],
  ...Array.from({ length: 4 }, (_, i) => ["MPH", "mp-harmonic-data-" + i]),
  ...Array.from({ length: 4 }, (_, i) => ["MP40", "mp40-data-" + i]),
];
export function mergeExpanded(results) {
  const combined = new Map();
  for (const [source, branch, index] of results) {
    if (!index?.rows || typeof index.rows !== "object") continue;
    for (const [id, entry] of Object.entries(index.rows)) {
      if (!/^[\w-]+$/.test(id) || !Array.isArray(entry) || entry.length !== 6)
        continue;
      const [formula, sg, minimum, file, original, status] = entry;
      if (
        typeof formula !== "string" ||
        !formula ||
        !Number.isInteger(sg) ||
        sg < 0 ||
        sg > 230 ||
        (minimum !== null && !Number.isFinite(minimum)) ||
        typeof original !== "string" ||
        (file && (file !== "bands/" + id + ".json.gz" || minimum === null)) ||
        (source === "MP40" &&
          !["Stable", "completed-phonon unStable"].includes(status))
      )
        continue;
      const key = source + ":" + id;
      const old = combined.get(key);
      if (old?.url && !file) continue;
      // Deployment snapshots keep selected spectra next to their indexes.
      const local =
        file && index.local?.includes(id)
          ? "data/expanded/" + source + "/" + id + ".json.gz"
          : old?.local;
      combined.set(key, {
        id,
        formula,
        source,
        sg,
        minimum,
        original,
        status,
        local,
        url: file
          ? root +
            (/^[a-f0-9]{40}$/.test(index.revision) ? index.revision : branch) +
            "/" +
            file
          : null,
      });
    }
  }
  return Array.from(combined.values());
}
export async function readExpanded(read, bundled = false) {
  const results = await Promise.allSettled(
    feeds.map(async ([source, branch]) => {
      // The CDN may temporarily cache a previous index while data batches publish.
      const index = await read(
        bundled
          ? "data/expanded/" + branch + ".json.gz"
          : root + branch + "/index.json.gz",
        {
          signal: AbortSignal.timeout?.(20000),
        },
      );
      if (!bundled) delete index.local;
      return [source, branch, index];
    }),
  );
  return mergeExpanded(
    results.filter((r) => r.status === "fulfilled").map((r) => r.value),
  );
}
