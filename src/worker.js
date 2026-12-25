import { parseJson, phonopy, table, decode, archive } from "./data.js";
let data;
const progress = (value) => postMessage({ progress: value });
self.onmessage = async ({ data: request }) => {
  try {
    if (request.load) {
      const { strain } = request;
      const file = request.sample
        ? new Blob([
            Uint8Array.from(atob(__GAAS_GZIP__), (c) => c.charCodeAt(0)),
          ])
        : request.file;
      if (!file) throw Error("No phonon data received.");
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
          // The bundled GaAs file contains mass-weighted, basis-phased vectors.
          const masses =
            request.sample && json.atom_types?.join() === "Ga,As"
              ? [69.723, 74.9216]
              : null;
          data = await parseJson(json, strain, progress, masses);
        }
      }
      const m = data.m;
      postMessage({ meta: m }, [m.freq.buffer]);
    } else {
      const vector = await data.get(request.i, request.b);
      postMessage(
        {
          vector,
          i: request.i,
          b: request.b,
          q: data.m.q[request.i],
          key: request.key,
        },
        [vector.buffer],
      );
    }
  } catch (e) {
    postMessage({ error: String(e.message).slice(0, 240), key: request.key });
  }
};
