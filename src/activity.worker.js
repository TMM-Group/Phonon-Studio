import * as moyo from "@spglib/moyo-wasm";
import wasm from "@spglib/moyo-wasm/moyo_wasm_bg.wasm?url";
import { analyzeSites, analyzeStructure, corundum } from "./activity.js";
import { parseStructure } from "./parseStructure.js";
self.onmessage = async ({ data }) => {
  try {
    await moyo.default({ module_or_path: wasm });
    let result;
    if (data.mode === "sites") {
      result = analyzeSites(moyo, data.number, data.sites);
    } else {
      const cell =
        data.mode === "example"
          ? corundum(moyo)
          : data.mode === "import"
            ? await parseStructure(await data.file.text())
            : data.cell;
      result = analyzeStructure(moyo, cell, data.symprec, data.withOperators);
    }
    postMessage({ result });
  } catch (e) {
    postMessage({ error: String(e.message || e).slice(0, 240) });
  }
};
