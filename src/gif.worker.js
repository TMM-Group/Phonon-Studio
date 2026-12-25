import { GIFEncoder, quantize, applyPalette } from "gifenc";
const encoder = GIFEncoder();
let palette;
self.onmessage = ({ data: { data, width, height, n, frames } }) => {
  try {
    // Reuse a single palette so highlights on the same atom do not flicker.
    if (n === 0) palette = quantize(data, 256, { format: "rgb565" });
    const index = applyPalette(data, palette, "rgb565");
    encoder.writeFrame(index, width, height, {
      palette: n === 0 ? palette : undefined,
      repeat: 0,
      delay: 10 * Math.round(160 / frames),
    });
    if (n + 1 === frames) {
      encoder.finish();
      const bytes = encoder.bytesView();
      postMessage({ bytes }, [bytes.buffer]);
    } else postMessage({});
  } catch (e) {
    postMessage({ error: e.message });
  }
};
