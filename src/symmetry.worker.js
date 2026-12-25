import init, { analyze_cell } from "@spglib/moyo-wasm";
import wasm from "@spglib/moyo-wasm/moyo_wasm_bg.wasm?url";
import { analyzeInput } from "./symmetry.js";
self.onmessage = async ({ data }) => {
  try {
    await init({ module_or_path: wasm });
    self.postMessage(analyzeInput(analyze_cell, data));
  } catch {
    self.postMessage(null);
  }
};
