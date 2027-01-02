// Rows of the viewer rotation are the right, up and toward-viewer vectors.
// Use the displayed direct basis, including non-orthogonal primitive cells.
const cross = ([a, b, c], [x, y, z]) => [
  b * z - c * y,
  c * x - a * z,
  a * y - b * x,
];
export function direction(v) {
  const length = Math.hypot(...v);
  return v.map((x) => x / length);
}
export function viewAlong(lattice, index) {
  const normal = direction(lattice[index]);
  if (index === 2) {
    // Looking down c, keep the projection of a horizontal and pointing right.
    const up = direction(cross(normal, lattice[0]));
    return [cross(up, normal), up, normal];
  }
  // Looking down a or b, keep the projection of c pointing up.
  const right = direction(cross(lattice[2], normal));
  return [right, cross(normal, right), normal];
}

// Apply incremental rotations in screen coordinates so dragging also works
// at the poles and never has to invert a snapped frame to Euler angles.
export function dragView([x, y, z], yaw, pitch) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const a = Math.cos(pitch),
    b = Math.sin(pitch);
  const right = x.map((v, i) => c * v + s * z[i]);
  const depth = z.map((v, i) => c * v - s * x[i]);
  const up = y.map((v, i) => a * v - b * depth[i]);
  const forward = direction(cross(right, up));
  const horizontal = direction(right);
  return [horizontal, cross(forward, horizontal), forward];
}
