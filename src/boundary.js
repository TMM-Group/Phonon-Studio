// Display coordinates in the original input-cell fractional basis. Keep the
// integer translation relative to the actual input site, including unwrapped
// sites, so that a non-Gamma eigenvector retains its Bloch phase.
export const displayLimit = 100000;
const eps = 1e-8;

export function boundaryImages(m, ranges, closed = false, enumerate = false) {
  if (
    !ranges ||
    ranges.length !== 3 ||
    !ranges.every(
      (r) =>
        r.length === 2 &&
        r.every((x) => Number.isFinite(x) && Math.abs(x) <= 100) &&
        r[0] < r[1],
    )
  )
    return {
      error: "Enter increasing fractional limits between −100 and 100.",
    };
  let count = 0;
  const boxes = [];
  for (const [site, f] of m.pos.entries()) {
    const lo = f.map((x, k) => Math.ceil(ranges[k][0] - x - eps));
    const hi = f.map((x, k) =>
      closed
        ? Math.floor(ranges[k][1] - x + eps)
        : Math.ceil(ranges[k][1] - x - eps) - 1,
    );
    const size = lo.reduce((n, a, i) => n * Math.max(0, hi[i] - a + 1), 1);
    count += size;
    if (count > displayLimit)
      return {
        error: "More than 100,000 display positions. Reduce the range.",
      };
    if (size && enumerate) boxes.push({ site, lo, hi });
  }
  if (!count)
    return {
      error: "No sites in this range. Widen it or include upper faces.",
    };
  if (!enumerate) return { count };
  const images = new Float32Array(count * 4);
  let i = 0;
  for (const { site, lo, hi } of boxes)
    for (let a = lo[0]; a <= hi[0]; a++)
      for (let b = lo[1]; b <= hi[1]; b++)
        for (let c = lo[2]; c <= hi[2]; c++, i += 4)
          images.set([a, b, c, site], i);
  return { count, images };
}

export const repeatRange = (reps) => reps.map((n) => [0, n]);
