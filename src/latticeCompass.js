import { direction } from "./axisViews.js";
import { dot } from "./data.js";

// Project the displayed direct basis in a common 160 × 160 drawing space.
// Keep the arrow paths and text anchors identical for the viewer and exports.
function projectAxes(lattice, rot) {
  const axes = lattice
    .map((v, j) => {
      const unit = direction(v);
      return {
        j,
        x: dot(unit, rot[0]) * 50,
        y: -dot(unit, rot[1]) * 50,
        depth: dot(unit, rot[2]),
      };
    })
    .sort((a, b) => a.depth - b.depth);
  const labels = [],
    arrows = [];
  let endOn;
  for (const { j, x, y } of axes) {
    const length = Math.hypot(x, y);
    // An end-on axis has no well-defined projected direction.
    if (length < 4 && endOn == null) {
      endOn = j;
      continue;
    }
    const s = Math.atan2(y, x);
    const head = Math.min(13, length * 0.6);
    const point = (l, w) =>
      (80 + l * Math.cos(s) - w * Math.sin(s)).toFixed(2) +
      " " +
      (80 + l * Math.sin(s) + w * Math.cos(s)).toFixed(2);
    const base = length - head,
      wing = head * 0.52;
    const path =
      "M" +
      [
        point(0, 2),
        point(base, 2),
        point(base, wing),
        point(length, 0),
        point(base, -wing),
        point(base, -2),
        point(0, -2),
      ].join("L") +
      "Z";
    arrows.push({ j, path });
    // Separate labels for nearly parallel projected axes.
    const reach = Math.max(35, length + 15);
    let angle = s;
    for (let n = 0; n < 13; n++) {
      const px = 80 + reach * Math.cos(angle);
      const py = 80 + reach * Math.sin(angle);
      if (!labels.some((l) => Math.hypot(l.px - px, l.py - py) < 24)) {
        labels.push({ j, px, py });
        break;
      }
      angle = s + (n % 2 ? -1 : 1) * (1 + Math.floor(n / 2)) * 0.4;
    }
  }
  return { arrows, labels, endOn };
}

export function drawCompass(
  ctx,
  lattice,
  rot,
  { x = 0, y = 0, size = 160, light = false, svg = false } = {},
) {
  if (!lattice || !rot || ![x, y, size].every(Number.isFinite) || size <= 0)
    return "";
  const { arrows, labels, endOn } = projectAxes(lattice, rot);
  const hues = light
    ? ["#be374a", "#007a60", "#2255bd"]
    : ["#fe7984", "#56ecc6", "#559ffc"];
  const ink = light ? "#172134" : "#fafaff";
  const radius = endOn == null ? 5 : 15;
  const origin = endOn == null ? ink : hues[endOn];
  if (endOn != null) labels.push({ j: endOn, px: 80, py: 80 });
  const textColor = (j) =>
    j === endOn ? (light ? "#ffffff" : "#0e1520") : ink;
  const scale = size / 160;

  if (svg) {
    // All markup values are numeric coordinates, fixed colors or a/b/c.
    return (
      '<g id="lattice-axes" transform="translate(' +
      x +
      " " +
      y +
      ") scale(" +
      scale +
      ')" font-family="sans-serif" font-size="29" font-weight="600" font-style="italic" text-anchor="middle" dominant-baseline="central">' +
      arrows
        .map(({ j, path }) => '<path fill="' + hues[j] + '" d="' + path + '"/>')
        .join("") +
      '<circle cx="80" cy="80" r="' +
      radius +
      '" fill="' +
      origin +
      '"/>' +
      labels
        .map(
          ({ j, px, py }) =>
            '<text x="' +
            px.toFixed(2) +
            '" y="' +
            py.toFixed(2) +
            '" fill="' +
            textColor(j) +
            '">' +
            "abc"[j] +
            "</text>",
        )
        .join("") +
      "</g>"
    );
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  for (const { j, path } of arrows) {
    ctx.fillStyle = hues[j];
    ctx.fill(new Path2D(path));
  }
  ctx.beginPath();
  ctx.arc(80, 80, radius, 0, 2 * Math.PI);
  ctx.fillStyle = origin;
  ctx.fill();
  ctx.font = "italic 600 29px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const { j, px, py } of labels) {
    ctx.fillStyle = textColor(j);
    ctx.fillText("abc"[j], px, py);
  }
  ctx.restore();
}
