// Cache only small, public library responses. Keep imports and parsed
// eigenvectors out of this cache. The active worker owns the latter.
const cached = new Map();
const limit = 4 * 1024 * 1024;
let bytes = 0;

export async function modeFile(source, signal) {
  if (source.file) return source.file;
  if (source.url === "data/phonix-gaas.json.gz") return null;
  if (!source.url) throw Error("No spectrum was selected.");
  const url = new URL(source.url, document.baseURI).href;
  const hit = cached.get(url);
  if (hit) {
    cached.delete(url);
    if (hit.until > Date.now()) {
      cached.set(url, hit);
      return hit.blob;
    }
    bytes -= hit.blob.size;
  }
  const options = { credentials: "omit", signal };
  let response;
  if (source.local) {
    try {
      response = await fetch(new URL(source.local, document.baseURI), options);
    } catch (err) {
      if (signal.aborted) throw err;
    }
  }
  if (
    !response?.ok ||
    response.headers.get("content-type")?.includes("text/html")
  )
    response = await fetch(url, options);
  if (!response.ok)
    throw Error(
      "Data source returned HTTP " +
        response.status +
        ". Try a different record or a local file.",
    );
  const blob = await response.blob();
  const control = response.headers.get("Cache-Control") || "";
  const ttl = Math.min(
    600,
    Number(control.match(/(?:^|,)\s*max-age=(\d+)/i)?.[1] ?? 300),
  );
  if (
    !signal.aborted &&
    blob.size &&
    blob.size <= limit &&
    !cached.has(url) &&
    ttl > 0 &&
    !/no-store|no-cache/i.test(control)
  ) {
    cached.set(url, { blob, until: Date.now() + ttl * 1000 });
    bytes += blob.size;
    while (bytes > limit || cached.size > 8) {
      const oldest = cached.keys().next().value;
      bytes -= cached.get(oldest).blob.size;
      cached.delete(oldest);
    }
  }
  return blob;
}
