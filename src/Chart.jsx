import React, { useState, useMemo, useRef, useLayoutEffect } from "react";
import { units } from "./data.js";
export const themes = {
  Journal: ["#fff", "#172134", "#d9dfe6", "#006598", "#c94926"],
  Monochrome: ["#fff", "#000", "#dedede", "#111", "#111"],
  "Colorblind safe": ["#fff", "#14202b", "#d6dde0", "#0072b2", "#d55e00"],
  Viridis: ["#fff", "#161823", "#dadfe3", "#30678d", "#21918c"],
  Studio: ["#0d141e", "#ebf0f9", "#354152", "#55ebc4", "#c298fc"],
};
export function useSize(ref) {
  const [s, set] = useState([600, 420]);
  useLayoutEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => {
      if (e.contentRect.width)
        set([
          Math.round(e.contentRect.width),
          Math.round(e.contentRect.height),
        ]);
    });
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [ref]);
  return s;
}
// Assign closely spaced symmetry labels to separate baselines. Keep the
// original tick position even when the text needs a small inset at the edge.
function placeLabels(labels, fs, width) {
  const ends = [];
  for (const label of labels) {
    let em = 0;
    for (const c of label.s)
      em += /[|I/]/.test(c)
        ? 0.4
        : /[₀-₉]/.test(c)
          ? 0.5
          : /[WM]/.test(c)
            ? 1
            : 0.82;
    const half = (fs * em) / 2;
    label.center = Math.max(half + 2, Math.min(label.x, width - half - 2));
    const row = ends.findIndex((end) => label.center - half >= end + 4);
    label.row = row < 0 ? ends.length : row;
    ends[label.row] = label.center + half;
  }
  return ends.length;
}
export function scale(m, unit, width, height, print = false, fonts = 19) {
  const u = units[unit],
    small = width < 450,
    fs = print ? fonts : small ? 12 : 14;
  const left = print ? 87 : small ? 54 : 70,
    top = print ? 26 : 17,
    right = width - (print ? 30 : 23);
  let low = 0,
    high = 0;
  for (const f of m.freq) {
    low = Math.min(f * u, low);
    high = Math.max(f * u, high);
  }
  if (low > -(high || 1) * 0.00001) low = 0;
  const step0 =
    (high - low || 1) / Math.min(9, Math.max(4, Math.round(height / 45)));
  const order = 10 ** Math.floor(Math.log10(step0));
  const step =
    order * [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((x) => x >= step0 / order);
  const ymin = Math.floor(low / step) * step,
    ymax = Math.ceil((high || (!low ? 1 : 0)) / step) * step;
  const x = (i) =>
    m.x.length === 1
      ? (left + right) / 2
      : left + ((right - left) * (m.x[i] - m.x[0])) / (m.x.at(-1) - m.x[0]);
  const ticks = Array.from(
    { length: 1 + Math.round((ymax - ymin) / step) },
    (_, i) => +(ymin + i * step).toPrecision(6),
  );
  const labels = [];
  for (const [i, s] of [...m.labels].sort((a, b) => a[0] - b[0])) {
    const prev = labels.at(-1);
    const q = !m.pathOnly && m.q[i];
    const detail =
      q && s + "  (" + q.map((v) => +v.toFixed(7)).join(", ") + ")";
    if (prev && prev.x === x(i)) {
      if (detail && !prev.details.includes(detail)) prev.details.push(detail);
      if (prev.s !== s)
        prev.s = [
          ...new Set([...prev.s.split(/[|/]/), ...s.split(/[|/]/)]),
        ].join("|");
    } else labels.push({ x: x(i), s, details: detail ? [detail] : [] });
  }
  if (!labels.length) {
    const count = Math.min(5, m.q.length);
    for (let i = 0; i < count; i++) {
      const j = Math.round(((m.q.length - 1) * i) / Math.max(1, count - 1));
      labels.push({ x: x(j), s: m.q.length === 1 ? "Γ" : m.x[j].toFixed(2) });
    }
  }
  const rows = placeLabels(labels, fs, width);
  const spacing = Math.ceil(fs * 1.2) + 1;
  const extra = Math.min(Math.floor(height * 0.36), (rows - 1) * spacing);
  const bottom = height - (print ? 48 : 39) - extra;
  const y = (v) => bottom - ((bottom - top) * (v - ymin)) / (ymax - ymin);
  return {
    left,
    right,
    top,
    bottom,
    u,
    x,
    y,
    ticks,
    labels,
    small,
    fs,
    spacing,
  };
}
// Keep fractional coordinates inspectable even when two path endpoints
// occupy one axis position. Do not invent q vectors for distance-only files.
function TickDetails({ label, source, width, bottom, fs }) {
  const lines = source ? [source, ...label.details] : label.details;
  const size = Math.min(fs, 13);
  const w = Math.min(
    width - 8,
    Math.max(...lines.map((s) => s.length)) * size * 0.64 + 20,
  );
  const h = lines.length * (size + 5) + 12;
  const left = Math.max(4, Math.min(width - w - 4, label.center - w / 2));
  return (
    <g
      transform={"translate(" + left + " " + (bottom - h - 7) + ")"}
      pointerEvents="none"
      role="tooltip"
    >
      <rect
        width={w}
        height={h}
        rx={6}
        fill="var(--tooltip)"
        stroke="var(--border)"
      />
      {lines.map((line, i) => (
        <text
          key={i}
          x={10}
          y={6 + size + i * (size + 5)}
          fontSize={size}
          fill={source && !i ? "var(--mint)" : "var(--text)"}
          textLength={line.length * size * 0.64 > w - 20 ? w - 20 : undefined}
          lengthAdjust="spacingAndGlyphs"
        >
          {line}
        </text>
      ))}
    </g>
  );
}
function line(m, b, g) {
  let d = "";
  for (const [a, end] of m.seg) {
    for (let i = a; i < end; i++) {
      const x = g.x(i),
        y = g.y(m.freq[i * m.nb + b] * g.u);
      if (end - a === 1) d += "M" + (x - 4) + " " + y + "h8";
      else d += (i === a ? "M" : "L") + x.toFixed(3) + " " + y.toFixed(3);
    }
  }
  return d;
}
export function Plot({
  m,
  unit,
  theme = "Studio",
  width,
  height,
  print = false,
  weight = 2,
  fonts = 19,
  font = "DejaVu Sans",
  show = [true, true],
  onPick,
  selection,
}) {
  const [bg, ink, grid, lo, hi] = print
    ? themes[theme]
    : [
        "var(--surface)",
        "var(--text)",
        "var(--grid)",
        "var(--lo)",
        "var(--hi)",
      ];
  const g = useMemo(
    () => scale(m, unit, width, height, print, fonts),
    [m, unit, width, height, print, fonts],
  );
  const {
    left,
    right,
    top,
    bottom,
    u,
    x,
    y,
    ticks,
    labels,
    small,
    fs,
    spacing,
  } = g;
  const [hover, setHover] = useState();
  const [tick, setTick] = useState();
  function point(e) {
    // The hit rectangle excludes the axes. Use the SVG's own coordinate
    // transform so the pointer and the plotted data share one origin.
    const matrix = e.currentTarget.ownerSVGElement.getScreenCTM();
    if (!matrix) return;
    const { x: px, y: py } = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      matrix.inverse(),
    );
    let q = 0,
      l = 0,
      h = m.q.length - 1;
    while (l < h) {
      const k = (l + h) >> 1;
      if (x(k) < px) l = k + 1;
      else h = k;
    }
    q = l > 0 && px - x(l - 1) < x(l) - px ? l - 1 : l;
    let nearest = Infinity,
      sel;
    let start = q;
    while (start > 0 && x(start - 1) === x(q)) start--;
    for (let i = start; i < m.q.length && x(i) === x(q); i++)
      for (let b = 0; b < m.nb; b++) {
        if (!show[+(b >= 3)]) continue;
        const dist = Math.abs(y(m.freq[i * m.nb + b] * u) - py);
        if (dist < nearest) {
          nearest = dist;
          sel = { i, b };
        }
      }
    return sel;
  }
  const paths = useMemo(
    () => Array.from({ length: m.nb }, (_, b) => line(m, b, g)),
    [m, g],
  );
  const current =
    hover && hover.i < m.q.length && hover.b < m.nb ? hover : selection;
  const value = current && m.freq[current.i * m.nb + current.b] * u;
  const xp = current ? x(current.i) : 0,
    yp = current ? y(value) : 0;
  const tag = current ? value.toFixed(2) + " " + unit : "",
    tw = tag.length * fs * 0.62 + 14;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={"0 0 " + width + " " + height}
      width={width}
      height={height}
      fontSize={fs}
      fontFamily={print ? font : "Inter Variable, sans-serif"}
      role={print ? "img" : "group"}
      aria-label={"Phonon frequencies in " + unit}
    >
      {print && <rect width={width} height={height} fill={bg} />}
      {ticks.map((t) => (
        <g key={t}>
          <path
            d={"M" + left + " " + y(t) + "H" + right}
            stroke={t === 0 ? ink : grid}
            strokeWidth={t === 0 ? 1.15 : 0.8}
            opacity={print && t !== 0 ? 0.45 : 1}
          />
          <path d={"M" + left + " " + y(t) + "h-5"} stroke={ink} />
          <text x={left - 11} y={y(t) + fs * 0.34} fill={ink} textAnchor="end">
            {t}
          </text>
        </g>
      ))}
      {labels.map(({ x, s, center, row, details }, i) => (
        <g key={i}>
          {print && details?.length > 0 && (
            <title>
              {[m.pathLabelSource, ...details].filter(Boolean).join(" · ")}
            </title>
          )}
          <path
            d={"M" + x + " " + top + "V" + bottom}
            stroke={print ? "#8e939c" : "#738194"}
            strokeWidth={0.95}
            strokeDasharray="4 5"
          />
          <path d={"M" + x + " " + bottom + "v5"} stroke={ink} />
          <text
            x={center}
            {...(!print &&
              details?.length > 0 && {
                tabIndex: 0,
                "aria-label": details.join(" · "),
                style: { cursor: "help" },
                onPointerEnter: () => setTick(labels[i]),
                onPointerLeave: (e) => {
                  if (e.pointerType !== "touch") setTick(null);
                },
                onClick: () => setTick(labels[i]),
                onFocus: () => setTick(labels[i]),
                onBlur: () => setTick(null),
                onKeyDown: (e) => {
                  if (e.key === "Escape") setTick(null);
                },
              })}
            y={bottom + fs + 9 + row * spacing}
            fill={ink}
            textAnchor="middle"
          >
            {s}
          </text>
        </g>
      ))}
      <rect
        x={left}
        y={top}
        width={right - left}
        height={bottom - top}
        fill="none"
        stroke={ink}
        strokeOpacity={print ? 1 : 0.58}
        strokeWidth={print ? 1.6 : 1}
      />
      <text
        transform={
          "translate(" +
          (print ? 26 : small ? 13 : 19) +
          " " +
          (top + bottom) / 2 +
          ") rotate(-90)"
        }
        fill={ink}
        fontWeight={print ? 400 : 500}
        textAnchor="middle"
        fontSize={fs + 1}
      >
        Frequency ({unit})
      </text>
      {paths.map(
        (d, b) =>
          show[+(b >= 3)] && (
            <path
              key={b}
              d={d}
              stroke={b < 3 ? lo : hi}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={print ? weight : m.nb > 60 ? 1.15 : 2.15}
              fill="none"
              strokeDasharray={
                theme === "Monochrome" && b >= 3 ? "6 3" : undefined
              }
            />
          ),
      )}
      {current && show[+(current.b >= 3)] && (
        <g pointerEvents="none">
          <path
            d={"M" + xp + " " + top + "V" + bottom}
            stroke="var(--pick)"
            strokeWidth="1.4"
            strokeDasharray="5 4"
          />
          <circle
            cx={xp}
            cy={yp}
            r={5.7}
            fill="var(--surface)"
            stroke="var(--pick)"
            strokeWidth="2.1"
          />
          <circle cx={xp} cy={yp} r={2.7} fill="var(--pick)" />
          <g
            transform={
              "translate(" +
              (xp + tw + 10 < width ? xp + 10 : xp - tw - 10) +
              " " +
              Math.max(2, yp - 38) +
              ")"
            }
          >
            <rect
              width={tw}
              height="28"
              rx="5"
              fill="var(--tooltip)"
              stroke="var(--pick)"
            />
            <text
              x={tw / 2}
              y="19"
              textAnchor="middle"
              fill="var(--pick)"
              fontWeight="650"
            >
              {tag}
            </text>
          </g>
        </g>
      )}
      {!print && labels.includes(tick) && (
        <TickDetails
          label={tick}
          source={m.pathLabelSource}
          width={width}
          bottom={bottom}
          fs={fs}
        />
      )}
      {!print && (
        <rect
          x={left - 4}
          width={right - left + 8}
          y={top - 5}
          height={bottom - top + 10}
          fill="transparent"
          style={{ cursor: "crosshair", touchAction: "none" }}
          onPointerMove={(e) => {
            const s = point(e);
            if (s && e.buttons === 1) onPick(s);
            setHover(s);
          }}
          onPointerLeave={() => setHover(null)}
          onPointerDown={(e) => {
            setTick(null);
            const s = point(e);
            if (s) onPick(s);
          }}
          onPointerUp={() => setHover(null)}
        />
      )}
    </svg>
  );
}
export function Chart(props) {
  const ref = useRef(),
    [w, h] = useSize(ref),
    [visible, setShow] = useState([true, true]);
  // Ordering by frequency cannot determine mode character near a crossing
  // or an instability. Name the groups by the indices actually drawn.
  const { nb } = props.m;
  const show = nb <= 3 ? [true, false] : visible;
  const groups = [nb === 1 ? "Branch 1" : "Branches 1–" + Math.min(3, nb)];
  if (nb > 3) groups.push(nb === 4 ? "Branch 4" : "Branches 4–" + nb);
  return (
    <>
      <div
        ref={ref}
        className="plot"
        tabIndex="0"
        aria-label="Use arrow keys to move along the dispersion"
      >
        <Plot
          {...props}
          width={Math.max(200, w)}
          height={Math.max(180, h)}
          show={show}
        />
      </div>
      <div className="legend">
        {groups.map((s, i) => (
          <button
            key={s}
            disabled={nb <= 3}
            aria-pressed={show[i]}
            title="Grouped by branch index. Inspect eigenvectors to identify mode character."
            onClick={() => {
              const a = [...show];
              a[i] = !a[i];
              if (!a.some(Boolean)) a[1 - i] = true;
              setShow(a);
            }}
          >
            <i style={{ background: i ? "var(--hi)" : "var(--lo)" }} />
            {s}
          </button>
        ))}
      </div>
    </>
  );
}
