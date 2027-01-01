// The Phonix GaAs README illustration uses the K–Γ limit of the LO mode.
// Γ is repeated at the K–Γ / Γ–L boundary; identical q and frequency do not
// imply identical longitudinal eigenvectors in a polar crystal.
export function gaasGammaIndex(m, source) {
  if (
    source.source !== "PX" ||
    source.id !== "2534" ||
    source.url !== "data/phonix-gaas.json.gz" ||
    !m.vectors ||
    m.nb !== 6 ||
    m.types.join(",") !== "Ga,As"
  )
    return -1;

  const labels = new Map(m.labels);
  const isGamma = (q) => q?.every((x) => Math.abs(x) < 1e-8);
  const segment = m.seg.find(([start, end]) => {
    const label = labels.get(start);
    return (
      (label === "K" || label === "U/K" || label === "U|K") &&
      labels.get(end - 1) === "Γ" &&
      !isGamma(m.q[end - 2]) &&
      isGamma(m.q[end - 1]) &&
      isGamma(m.q[end]) &&
      Math.abs(m.x[end - 1] - m.x[end]) < 1e-8
    );
  });
  return segment ? segment[1] - 1 : -1;
}
