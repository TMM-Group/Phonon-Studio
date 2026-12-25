import { gunzipSync } from "fflate";

const decoder = new TextDecoder("utf-8", { fatal: true });
const factors = Array.from({ length: 16 }, (_, i) => 10 ** i);

function invalid() {
  throw Error("Invalid or incomplete Phonix dispersion data.");
}

// Inverse of scripts/pack_bands.py. Decode directly into the q-major rows
// consumed by parseJson. Each prediction uses exact, bounded integers.
export function unpack(bytes) {
  const data = gunzipSync(bytes);
  if (data[0] === 123) return JSON.parse(decoder.decode(data));
  if (data.length < 8 || decoder.decode(data.subarray(0, 4)) !== "PSB1")
    invalid();
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let pos = 8 + view.getUint32(4, true);
  if (pos >= data.length) invalid();
  const [n, nb, record] = JSON.parse(decoder.decode(data.subarray(8, pos)));
  if (
    !record?.archiveBands ||
    !Number.isSafeInteger(n) ||
    n < 1 ||
    !Number.isSafeInteger(nb) ||
    nb < 1 ||
    n * (nb + 1) > data.length - pos
  )
    invalid();

  const x = new Array(n);
  const frequencies = Array.from({ length: n }, () => new Array(nb));
  for (let b = -1; b < nb; b++) {
    let previous = 0,
      slope = 0,
      scale;
    for (let i = 0; i < n; i++) {
      let value;
      if (data[pos] === 0) {
        const marker = data[pos + 1];
        pos += 2;
        if (marker === 255) {
          if (pos + 8 > data.length) invalid();
          value = view.getFloat64(pos, true);
          pos += 8;
          if (!Number.isFinite(value)) invalid();
          scale = undefined;
        } else {
          scale = factors[marker];
          previous = slope = 0;
        }
      }
      if (value === undefined) {
        if (!scale) invalid();
        let code = 0;
        for (let shift = 0; ; shift += 7) {
          if (pos >= data.length || shift > 28) invalid();
          const part = data[pos++];
          if (shift === 28 && part > 3) invalid();
          code |= (part & 127) << shift;
          if (part < 128) break;
        }
        if (!code) invalid();
        const z = code - 1;
        slope += (z >>> 1) ^ -(z & 1);
        previous += slope;
        if (Math.abs(previous) >= 100000000) invalid();
        value = previous / scale;
      }
      if (b === -1) x[i] = value;
      else frequencies[i][b] = value;
    }
  }
  if (pos !== data.length) invalid();
  Object.assign(record.archiveBands, { x, frequencies });
  return record;
}
