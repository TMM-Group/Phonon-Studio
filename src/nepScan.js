// The same fixed-cell structures as the POSCAR and CIF export.
import { buildMode, checkScan } from "./frozen.js";

export const modelUrl =
  "https://raw.githubusercontent.com/brucefan1983/GPUMD/v4.9/potentials/nep/nep89_20250409/nep89_20250409.txt";
export const modelDigest =
  "75168ece02e840e4a32644f982b78d43cba697f5b64b4c8134ab66c7a8c28be1";
export const modelBytes = 15622195;
export const maxBrowserAtoms = 256;

export async function readWeights(file) {
  if (!globalThis.crypto?.subtle)
    throw Error(
      "Open Studio over HTTPS or localhost to verify the NEP89 file.",
    );
  if (file && file.size !== modelBytes)
    throw Error(
      "Select the unmodified NEP89 20250409 text file from GPUMD v4.9.",
    );
  const source =
    file ||
    (await fetch(modelUrl, {
      cache: "force-cache",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(90000),
    }).catch(() => {
      throw Error(
        "NEP89 download failed. Retry or choose a saved copy of the weights.",
      );
    }));
  if (!file && !source.ok)
    throw Error(
      "NEP89 download returned HTTP " +
        source.status +
        ". Choose a saved copy of the weights.",
    );
  const bytes = await source.arrayBuffer();
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const hex = Array.from(digest, (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
  if (hex !== modelDigest)
    throw Error(
      "This file differs from the reference NEP89 release. Select the original GPUMD v4.9 weights.",
    );
  return new TextDecoder().decode(bytes);
}

export function evaluateScan(
  engine,
  { m, q, vector, start, end, intervals, phase },
  progress = () => {},
) {
  const { grid, atoms } = checkScan(m, q, start, end, intervals, phase);
  if (atoms > maxBrowserAtoms)
    throw Error("Run larger supercells with the local Python script.");
  const mode = buildMode(m, q, vector, phase);
  const types = mode.atoms.map((a) => a.species);
  return grid.map((a, i) => {
    const pos = mode.atoms.map(({ p, delta }) =>
      p.map((v, j) => {
        const t = v + a * delta[j];
        return t - Math.floor(t);
      }),
    );
    const energy = engine.energy(mode.lattice, types, pos);
    if (!Number.isFinite(energy))
      throw Error(
        "Invalid NEP89 energy at " + a + " Å. Check the input geometry.",
      );
    progress(i + 1, grid.length);
    return [a, energy];
  });
}
