// Camera-space units and proportions shared with the WebGL arrow strip.
// A length of 1× matches the sixfold displacement used during playback.
export const arrowGain = 6;
export const arrowInk = "#ffcc45";
export const headRadius = 0.15;
export const headStart = 0.675;
export const stemFraction = 0.27;

export function phaseDegrees(radians) {
  return ((((-radians * 180) / Math.PI) % 360) + 360) % 360;
}

// Orthographic projection. A tip coming toward the viewer can emerge in
// front of the sphere, while one pointing away must clear its silhouette.
export function hiddenFraction(dx, dy, dz, radius) {
  const span = Math.hypot(dx, dy, Math.max(0, dz));
  return span > radius ? radius / span : 1;
}

// Clip the tail before painting in software. The WebGL and SVG renderers
// use the same shape with a per-fragment depth test for occlusion.
export function arrowPath(x, y, dx, dy, scale, start = 0) {
  const len = Math.hypot(dx, dy);
  if (len < scale * 1e-6 || start >= 1) return null;
  const wing = headRadius * scale;
  const stem = stemFraction * wing;
  const point = (f, w) =>
    [
      (x + f * dx - (w * dy) / len).toFixed(2),
      (y + f * dy + (w * dx) / len).toFixed(2),
    ].join(" ");
  const side = (sign) =>
    start < headStart
      ? [
          point(start, sign * stem),
          point(headStart, sign * stem),
          point(headStart, sign * wing),
        ]
      : [point(start, (sign * wing * (1 - start)) / (1 - headStart))];
  return "M" + [...side(1), point(1, 0), ...side(-1).reverse()].join("L") + "Z";
}
