import "./scripts/unbundle.mjs";
import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  base: "./",
  // Include the 39 KiB default spectrum in its parser, removing a serial
  // network request on cold starts. Still use the original gzipped data.
  define: {
    __GAAS_GZIP__: JSON.stringify(
      readFileSync(
        new URL("./public/data/phonix-gaas.json.gz", import.meta.url),
      ).toString("base64"),
    ),
  },
  plugins: [react()],
  worker: { format: "es" },
  build: { target: "es2022" },
});
