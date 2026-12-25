import { parseJson, phonopy, table, decode, archive } from "./data.js";
let data;
const progress = (value) => postMessage({ progress: value });
self.onmessage = async ({ data: request }) => {
  try {
    if (request.load) {
      let { file, url, strain } = request;
      if (!file) {
        const response = await fetch(url, { credentials: "omit" });
        if (!response.ok)
          throw Error(
            "Data source returned HTTP " +
              response.status +
              ". Try a different record or a local file.",
          );
        file = await response.blob();
      }
      const name = file.name || "data.json.gz";
      if (/\.tar\.gz$/i.test(name))
        data = await parseJson(await archive(file), undefined, progress);
      else if (/\.ya?ml$/i.test(name)) data = await phonopy(file, progress);
      else {
        let text = decode(new Uint8Array(await file.arrayBuffer()));
        if (/\.ya?ml\.gz$/i.test(name))
          data = await phonopy(new Blob([text]), progress);
        else if (/\.(csv|gp)$/i.test(name)) data = table(text, name);
        else {
          const json = JSON.parse(text);
          data = await parseJson(json, strain, progress);
        }
      }
      const m = data.m;
      postMessage({ meta: m }, [m.freq.buffer]);
    } else {
      const vector = await data.get(request.i, request.b);
      postMessage({ vector, q: data.m.q[request.i], key: request.key }, [
        vector.buffer,
      ]);
    }
  } catch (e) {
    postMessage({ error: String(e.message).slice(0, 240), key: request.key });
  }
};
