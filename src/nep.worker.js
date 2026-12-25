import { loadNEP } from "./nep89.js";
import { evaluateScan, readWeights } from "./nepScan.js";

self.onmessage = async ({ data }) => {
  try {
    const text = await readWeights(data.file);
    self.postMessage({ progress: "Preparing NEP89…" });
    const engine = loadNEP(text);
    const rows = evaluateScan(engine, data, (i, n) =>
      self.postMessage({ progress: "Evaluating " + i + " / " + n }),
    );
    self.postMessage({ rows });
  } catch (e) {
    self.postMessage({
      error: e.message || "Unable to run NEP89 with this structure.",
    });
  }
};
