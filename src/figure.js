import { fit, modes } from "./crystal.js";
import { drawCompass } from "./latticeCompass.js";
import {
  arrowPath,
  arrowGain,
  arrowInk,
  headRadius,
  hiddenFraction,
} from "./displacement.js";
import { renderer } from "./render.js";

export { arrowPath };

const project = (axis, v, k) =>
  axis[0] * v[k] + axis[1] * v[k + 1] + axis[2] * v[k + 2];
const tau = 2 * Math.PI;

// Phase maximizing the sum of squared in-plane displacements. A fixed
// phase of zero can hide an entire mode with purely imaginary components.
export function bestPhase(g, rot, mode) {
  if (!mode) return 0;
  const u = modes(g, mode.vector, mode.q);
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

export function createFigure(scene, width, options) {
  const { g, rot, p, mode, lattice } = scene;
  const {
    background,
    color = arrowInk,
    arrows = p.vectors,
    length = 1,
    animated,
    axes = true,
  } = options;
  const src = document.createElement("canvas"),
    out = document.createElement("canvas");
  const height = Math.round(width * 0.75);
  src.width = out.width = width;
  src.height = out.height = height;
  const ctx = out.getContext("2d", { willReadFrequently: animated });
  // Plain stills show the equilibrium crystal. Vector snapshots use the
  // exact same displaced positions, gain and phase as the on-screen frame.
  const amplitude = mode && (animated || arrows) ? p.amplitude : 0;
  const useArrows = !!(arrows && amplitude);
  const size =
    p.radius *
    (p.style === "Space filling" ? 2.04 : p.style === "Points" ? 0.48 : 1);
  const visible = g.poly?.fit ?? g;
  const box = fit(visible, rot, width, height, p.cell);
  const u = useArrows ? modes(g, mode.vector, mode.q) : null;
  const gain = length * arrowGain;
  const drawAxes = axes && lattice;
  const side = height * 0.155,
    pad = height * 0.02;
  // Guarantee clear space for the compass, moving the model right only
  // when the normal fit would extend into the left margin.
  const reserved = drawAxes ? side + 2 * pad : 0;
  let halfWidth = 0;
  for (let i = 0; i < visible.n; i++) {
    const margin =
      amplitude +
      Math.max(
        visible.atoms[7 * i + 3] * size,
        useArrows && i < g.n ? gain * amplitude + headRadius : 0,
      );
    for (let j = 0; j < 2; j++) {
      const reach =
        Math.abs(project(rot[j], visible.atoms, 7 * i) - box[j + 1]) + margin;
      if (j === 0) halfWidth = Math.max(halfWidth, reach);
      else box[0] = Math.min(box[0], (0.46 * height) / reach);
    }
  }
  if (p.cell)
    for (let i = 0; i < g.edges.length; i += 3)
      halfWidth = Math.max(
        halfWidth,
        Math.abs(project(rot[0], g.edges, i) - box[1]) + 0.1,
      );
  box[0] = Math.min(box[0], (width * 0.95 - reserved) / (2 * halfWidth));
  box[1] -= Math.max(0, reserved + halfWidth * box[0] - width / 2) / box[0];
  const [scale, cx, cy] = box;
  const engine = renderer(src);
  const gl = engine.gpu ? src.getContext("webgl2") : null;
  const params = {
    ...p,
    vectors: useArrows,
    amplitude,
    size,
    arrowColor: color,
    arrowScale: length,
  };
  function draw(settings, t) {
    engine.draw(g, mode, rot, box, settings, t);
    if (
      gl &&
      (gl.isContextLost() ||
        gl.drawingBufferWidth !== width ||
        gl.drawingBufferHeight !== height)
    )
      throw Error(
        "This device could not render the requested size. Choose a lower resolution.",
      );
  }
  function frame(degrees, svg = false) {
    // The export slider uses Re[u exp(i phase)]. Viewer time increases
    // with exp(−iωt), so convert once and use it for atoms and arrows.
    const t = (-tau * degrees) / 360;
    draw(svg ? { ...params, vectors: false } : params, t);
    ctx.clearRect(0, 0, width, height);
    if (background) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(src, 0, 0);
    let svgLayer = "",
      count = 0;
    if (u && (svg || !animated)) {
      const c = Math.cos(t),
        s = Math.sin(t);
      let paths = "";
      // As in the viewer, periodic shell helpers complete polyhedra but
      // do not introduce additional displacement arrows.
      for (let i = 0; i < g.n; i++) {
        const motion = (a) =>
          scale *
          amplitude *
          (c * project(a, u, i * 6) + s * project(a, u, i * 6 + 3));
        const vx = motion(rot[0]),
          vy = -motion(rot[1]),
          vz = motion(rot[2]);
        const dx = gain * vx,
          dy = gain * vy,
          dz = gain * vz;
        if (Math.hypot(dx, dy) < 1e-6 * scale) continue;
        if (hiddenFraction(dx, dy, dz, g.atoms[7 * i + 3] * size * scale) < 1)
          count++;
        if (!svg) {
          if (count) break;
          continue;
        }
        const x =
          width / 2 + scale * (project(rot[0], g.atoms, 7 * i) - cx) + vx;
        const y =
          height / 2 - scale * (project(rot[1], g.atoms, 7 * i) - cy) + vy;
        const d = arrowPath(x, y, dx, dy, scale);
        if (d) paths += '<path id="site-' + (i + 1) + '" d="' + d + '"/>';
      }
      if (svg && paths) {
        // Keep each vector editable while preserving the same occlusion by
        // atoms and bonds as the raster export. No arrows are baked into the
        // underlying crystal. The mask is rendered at the chosen print DPI.
        draw({ ...params, arrowMask: true }, t);
        const dims =
          ' x="0" y="0" width="' + width + '" height="' + height + '"';
        svgLayer =
          '<defs><mask id="arrow-visibility" maskUnits="userSpaceOnUse"' +
          dims +
          ">" +
          "<image" +
          dims +
          ' xlink:href="' +
          src.toDataURL("image/png") +
          '"/></mask></defs>' +
          '<g id="displacement-arrows" mask="url(#arrow-visibility)" fill="' +
          color +
          '">' +
          paths +
          "</g>";
      }
    }
    if (drawAxes) {
      const layer = drawCompass(ctx, lattice, rot, {
        x: pad,
        y: height - pad - side,
        size: side,
        light: background !== "#0d141e",
        svg,
      });
      if (svg) svgLayer += layer;
    }
    return { count, canvas: out, svgLayer };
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
