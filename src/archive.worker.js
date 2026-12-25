import { unpack } from "./packedBands.js";
import { parseJson } from "./data.js";
let job;
self.onmessage = async ({ data }) => {
  if (data.abort) {
    if (job?.key === data.abort) job.controller.abort();
    return;
  }
  const { url, key, prefetch } = data;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  job = { key, controller };
  try {
    const options = {
      signal: controller.signal,
      credentials: "omit",
      priority: prefetch ? "low" : "high",
      cache: "force-cache",
    };
    let res = await fetch(url, options);
    if (res.status === 404 && data.fallback)
      res = await fetch(data.fallback, options);
    if (!res.ok) throw Error("HTTP " + res.status);
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.byteLength > 12 * 1024 * 1024) throw Error("Record too large");
    if (self.crypto?.subtle) {
      const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
      const signature = Array.from(hash.slice(0, 8), (x) =>
        x.toString(16).padStart(2, "0"),
      ).join("");
      if (signature !== new URL(url).searchParams.get("v"))
        throw Error("Invalid archive checksum");
    }
    const { m } = await parseJson(unpack(bytes));
    if (!m.pathOnly || m.nb !== m.types.length * 3)
      throw Error("Inconsistent archive");
    if (!controller.signal.aborted)
      postMessage({ key, meta: m }, [m.freq.buffer]);
  } catch (err) {
    postMessage({
      key,
      error: controller.signal.aborted
        ? "The archive request timed out. Retry or choose another data source."
        : "Phonix record unavailable (" +
          err.message +
          "). Retry or choose another source.",
    });
  } finally {
    clearTimeout(timer);
    if (job?.key === key) job = null;
  }
};
