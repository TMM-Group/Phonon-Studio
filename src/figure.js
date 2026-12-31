import { fit, modes } from "./crystal.js";
import { imageModes } from "./polyhedra.js";
import { renderer } from "./render.js";

const project = (axis, v, k) =>
  axis[0] * v[k] + axis[1] * v[k + 1] + axis[2] * v[k + 2];
const tau = 2 * Math.PI;

// Phase maximizing the sum of squared in-plane displacements. A fixed
// phase of zero can hide an entire mode with purely imaginary components.
export function bestPhase(g, rot, mode) {
  if (!mode) return 0;
  const u = imageModes(g, modes(g, mode.vector, mode.q), mode);
  let a = 0,
    b = 0;
  for (let i = 0; i < u.length; i += 6)
    for (let j = 0; j < 2; j++) {
      const x = project(rot[j], u, i),
        y = project(rot[j], u, i + 3);
      a += x * x - y * y;
      b += 2 * x * y;
    }
  return (Math.round((Math.atan2(-b, a) * 90) / Math.PI) + 360) % 360;
}

export function arrowPath(x, y, dx, dy, size) {
  const len = Math.hypot(dx, dy);
  if (len < size * 0.015) return null;
  const head = Math.min(len * 0.46, size * 0.29),
    stem = head * 0.16,
    wing = head * 0.45;
  const point = (l, w) =>
    [
      (x + (l * dx - w * dy) / len).toFixed(2),
      (y + (l * dy + w * dx) / len).toFixed(2),
    ].join(" ");
  return (
    "M" +
    [
      point(0, stem),
      point(len - head, stem),
      point(len - head, wing),
      point(len, 0),
      point(len - head, -wing),
      point(len - head, -stem),
      point(0, -stem),
    ].join("L") +
    "Z"
  );
}

export function createFigure(scene, width, options) {
  const { g, rot, p, mode } = scene;
  const { background, color, arrows, length, animated } = options;
  const src = document.createElement("canvas"),
    out = document.createElement("canvas");
  const height = Math.round(width * 0.75);
  src.width = out.width = width;
  src.height = out.height = height;
  const ctx = out.getContext("2d", { willReadFrequently: animated });
  const amplitude = animated ? p.amplitude || 0.16 : 0;
  const size =
    p.radius *
    (p.style === "Space filling" ? 2.04 : p.style === "Points" ? 0.48 : 1);
  const visible = g.poly?.fit ?? g;
  const box = fit(visible, rot, width, height, p.cell);
  const useArrows = arrows && !!mode;
  const u = useArrows
    ? imageModes(g, modes(g, mode.vector, mode.q), mode)
    : null;
  // Fit every phase using the complex-vector norm bound. Keep an invariant
  // camera throughout the cycle, including atoms across cell boundaries.
  for (let i = 0; i < visible.n; i++) {
    const margin =
      amplitude +
      Math.max(visible.atoms[7 * i + 3] * size, useArrows ? length : 0);
    for (let j = 0; j < 2; j++) {
      const reach =
        Math.abs(project(rot[j], visible.atoms, 7 * i) - box[j + 1]) + margin;
      box[0] = Math.min(box[0], (0.46 * (j ? height : width)) / reach);
    }
  }
  const [scale, cx, cy] = box;
  const line = Math.min(width * 0.0017, scale * length * 0.032);
  const stroke = color === "#ffffff" ? "#172134" : "#ffffff";
  const engine = renderer(src);
  const gl = engine.gpu ? src.getContext("webgl2") : null;
  const params = { ...p, vectors: false, amplitude, size };
  function frame(degrees, svg = false) {
    // Frozen scans use Re[u exp(i phase)]. Playback advances as exp(−iωt).
    const t = (-tau * degrees) / 360,
      c = Math.cos(t),
      s = Math.sin(t);
    engine.draw(g, mode, rot, box, params, t);
    if (
      gl &&
      (gl.isContextLost() ||
        gl.drawingBufferWidth !== width ||
        gl.drawingBufferHeight !== height)
    )
      throw Error(
        "This device could not render the requested size. Choose a lower resolution.",
      );
    ctx.clearRect(0, 0, width, height);
    if (background) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(src, 0, 0);
    ctx.strokeStyle = stroke;
    ctx.fillStyle = color;
    ctx.lineWidth = line;
    ctx.lineJoin = "round";
    let paths = "",
      count = 0;
    if (u)
      for (let i = 0; i < visible.n; i++) {
        const shift = (a) =>
          c * project(a, u, i * 6) + s * project(a, u, i * 6 + 3);
        const vx = scale * shift(rot[0]),
          vy = -scale * shift(rot[1]);
        const x =
          width / 2 +
          scale * (project(rot[0], visible.atoms, i * 7) - cx) +
          amplitude * vx;
        const y =
          height / 2 -
          scale * (project(rot[1], visible.atoms, i * 7) - cy) +
          amplitude * vy;
        const d = arrowPath(x, y, length * vx, length * vy, scale * length);
        if (!d) continue;
        count++;
        if (svg) paths += '<path id="site-' + (i + 1) + '" d="' + d + '"/>';
        else {
          const arrow = new Path2D(d);
          ctx.stroke(arrow);
          ctx.fill(arrow);
        }
      }
    return {
      count,
      canvas: out,
      svgLayer:
        '<g id="displacement-arrows" fill="' +
        color +
        '" stroke="' +
        stroke +
        '" stroke-width="' +
        line +
        '" stroke-linejoin="round" paint-order="stroke fill">' +
        paths +
        "</g>",
    };
  }
  function dispose() {
    engine.dispose();
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    src.width = src.height = out.width = out.height = 1;
  }
  return { frame, dispose, ctx, width, height };
}

export function crystalSVG({ canvas, svgLayer }, mm, cite) {
  const { width, height } = canvas;
  const desc = document.createElementNS("http://www.w3.org/2000/svg", "desc");
  desc.textContent = cite;
  return new Blob(
    [
      '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="' +
        mm +
        'mm" height="' +
        (mm * height) / width +
        'mm" viewBox="0 0 ' +
        width +
        " " +
        height +
        '">',
      new XMLSerializer().serializeToString(desc),
      '<image id="crystal" width="' +
        width +
        '" height="' +
        height +
        '" xlink:href="',
      canvas.toDataURL("image/png"),
      '"/>',
      svgLayer,
      "</svg>",
    ],
    { type: "image/svg+xml;charset=utf-8" },
  );
}

export async function encodeCycle(figure, phase, frames, signal, progress) {
  const worker = new Worker(new URL("./gif.worker.js", import.meta.url), {
    type: "module",
  });
  const { ctx, width, height } = figure;
  try {
    let bytes;
    for (let n = 0; n < frames; n++) {
      signal.throwIfAborted();
      figure.frame(phase - (360 * n) / frames);
      const { data } = ctx.getImageData(0, 0, width, height);
      // Keep only one uncompressed frame in flight.
      bytes = await new Promise((resolve, reject) => {
        const stop = () => reject(signal.reason);
        signal.addEventListener("abort", stop, { once: true });
        worker.onerror = () =>
          reject(Error("GIF encoder failed. Try a smaller width."));
        worker.onmessage = ({ data }) => {
          signal.removeEventListener("abort", stop);
          if (data.error) reject(Error(data.error));
          else resolve(data.bytes);
        };
        worker.postMessage({ data, width, height, n, frames }, [data.buffer]);
      });
      progress(n + 1);
    }
    return new Blob([bytes], { type: "image/gif" });
  } finally {
    worker.terminate();
  }
}
