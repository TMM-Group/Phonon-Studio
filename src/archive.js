// The index is an optional, additive layer over the same-origin seed.
// Never construct a URL from remote text other than a validated numeric ID.
export const feed =
  "https://raw.githubusercontent.com/TMM-Group/Phonon-Studio/phonix-data/";
export function archiveUrl(id, meta, local) {
  const folder = Math.ceil(parseInt(id, 10) / 1000);
  const prefix = local ? "data/archive/" : feed + folder + "/";
  return new URL(
    prefix + id + (local ? ".psb?v=" : ".px.gz?v=") + meta[4],
    document.baseURI,
  ).href;
}
let worker,
  serial = 0,
  pending = null,
  hover;
const cache = new Map();
let size = 0;
const budget = 12 * 1024 * 1024;
function put(url, meta) {
  const cost =
    meta.freq.byteLength + meta.q.length * 112 + meta.types.length * 144 + 2048;
  if (cost > budget || cache.has(url)) return;
  cache.set(url, { meta, cost });
  size += cost;
  while (size > budget || cache.size > 16) {
    const first = cache.keys().next().value;
    size -= cache.get(first).cost;
    cache.delete(first);
  }
}
function reader() {
  if (worker) return worker;
  const w = new Worker(new URL("./archive.worker.js", import.meta.url), {
    type: "module",
  });
  worker = w;
  w.onmessage = ({ data }) => {
    if (w !== worker || pending?.key !== data.key) return;
    const job = pending;
    pending = null;
    if (data.error) job.reject(new Error(data.error));
    else {
      put(job.url, data.meta);
      job.resolve(data.meta);
    }
  };
  w.onerror = () => {
    if (w !== worker) return;
    w.terminate();
    worker = null;
    const job = pending;
    pending = null;
    job?.reject(new Error("The archive reader stopped. Please try again."));
  };
  return w;
}
function request(url, prefetch = false) {
  const hit = cache.get(url);
  if (hit) {
    cache.delete(url);
    cache.set(url, hit);
    return Promise.resolve(hit.meta);
  }
  if (pending?.url === url) {
    if (!prefetch) pending.prefetch = false;
    return pending.promise;
  }
  if (prefetch && pending && !pending.prefetch) return Promise.resolve();
  cancelArchive();
  const w = reader(),
    key = ++serial;
  let resolve, reject;
  const promise = new Promise((yes, no) => {
    resolve = yes;
    reject = no;
  });
  pending = { url, key, promise, resolve, reject, prefetch };
  // A cached catalog can outlive the Pages snapshot it references.
  // Branch records moved outside the mirror still have their original hash.
  const path = new URL(url);
  const id = path.pathname.match(/\/(\d+(?:-volrelax)?)\.psb$/)?.[1];
  const fallback =
    id && parseInt(id, 10) > 3000
      ? archiveUrl(id, { 4: path.searchParams.get("v") }, false)
      : null;
  w.postMessage({ key, url, prefetch, fallback });
  return promise;
}
export function cancelArchive() {
  clearTimeout(hover);
  if (!pending) return;
  const job = pending;
  pending = null;
  worker?.postMessage({ abort: job.key });
  job.reject(new DOMException("Selection changed", "AbortError"));
}
export function warmReader() {
  if (!navigator.connection?.saveData) reader();
}
export function suggest(url, delay = 80) {
  clearTimeout(hover);
  if (
    !url ||
    navigator.connection?.saveData ||
    /2g/.test(navigator.connection?.effectiveType || "")
  )
    return;
  hover = setTimeout(() => request(url, true).catch(() => {}), delay);
}
export function readArchive(url) {
  clearTimeout(hover);
  return request(url);
}
