import React, { useRef, useEffect, useMemo, useState } from "react";
import { geometry, camera, fit } from "./crystal.js";
import { direction, dragView, viewAlong } from "./axisViews.js";
import { dot } from "./data.js";
import "./axisViews.css";
import { bondLimit } from "./bonds.js";
import { withPolyhedra } from "./polyhedra.js";
import { renderer } from "./render.js";
import { useSize } from "./Chart.jsx";
const view = [1.137, -0.054, 0.76];
const oblique = [0.56, 0.36, 0];
// Both the editor and the renderer consume this same immutable geometry.
// Switching branches, rotating or advancing the animation never rescans bonds.
export function useCrystalGeometry(m, p) {
  const cutoff =
    m?.types.length &&
    p.bonds &&
    p.style === "Ball and stick" &&
    p.displayAtoms <= bondLimit
      ? p.cutoff
      : 0;
  const base = useMemo(
    () =>
      m?.types.length ? geometry(m, p.reps, cutoff, p.bondRules, p) : null,
    [m, p.reps, cutoff, p.bondRules, p.scheme, p.ranges, p.closed, p.grid],
  );
  return useMemo(
    () =>
      base && p.polyhedra
        ? withPolyhedra(base, m, p.polyCenter, p.polyShell, p.bondRules)
        : base,
    [base, m, p.polyhedra, p.polyCenter, p.polyShell, p.bondRules],
  );
}
export default function Crystal({
  m,
  lattice = m.lattice,
  g,
  vector: mode,
  p,
  api,
  nearest,
  showNearest,
}) {
  const initial = p.conventional || !m.vectors ? oblique : view;
  const [aligned, setAligned] = useState(null);
  const directions = useMemo(() => lattice.map(direction), [lattice]);
  const holder = useRef(),
    canvas = useRef(),
    axis = useRef(),
    eng = useRef(),
    rotation = useRef(camera(...initial)),
    zoom = useRef(1),
    tick = useRef(0);
  const [w, h] = useSize(holder);
  useEffect(() => {
    rotation.current = camera(...initial);
    setAligned(null);
    zoom.current = 1;
    tick.current = 0;
  }, [m, initial, lattice]);
  useEffect(() => {
    const engine = renderer(canvas.current);
    eng.current = engine;
    return () => engine.dispose();
  }, []);
  useEffect(() => {
    let raf,
      last = performance.now(),
      inView = !!canvas.current.offsetWidth,
      dirty = true,
      rot,
      box,
      drag;
    const el = canvas.current;
    const size = (width, height) => {
      if (el.width !== width) el.width = width;
      if (el.height !== height) el.height = height;
      dirty = true;
    };
    const dpr = Math.min(
      Math.max(window.devicePixelRatio || 1, g.n < 500 ? 1.35 : 1),
      g.n < 5000 ? 2 : 1.25,
    );
    const normal = () =>
      size(Math.max(1, Math.round(w * dpr)), Math.max(1, Math.round(h * dpr)));
    normal();
    const style = getComputedStyle(el);
    const axisInk = style.color;
    const hues =
      style.colorScheme === "light"
        ? ["#be374a", "#007a60", "#2255bd"]
        : ["#fe7984", "#56ecc6", "#559ffc"];
    const axes = () => {
      const ctx = axis.current.getContext("2d");
      ctx.clearRect(0, 0, 160, 160);
      ctx.font = "italic 600 29px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const projected = directions
        .map((v, j) => ({
          j,
          x: dot(v, rot[0]) * 50,
          y: -dot(v, rot[1]) * 50,
          depth: dot(v, rot[2]),
        }))
        .sort((a, b) => a.depth - b.depth);
      const labels = [];
      let endOn;
      for (const { j, x, y } of projected) {
        // When an axis points at the viewer, indicate it at the origin
        // rather than drawing an arbitrary arrow from round-off noise.
        const length = Math.hypot(x, y);
        if (length < 10) {
          endOn = j;
          continue;
        }
        const s = Math.atan2(y, x);
        const tip = Math.min(14, length * 0.62);
        ctx.strokeStyle = ctx.fillStyle = hues[j];
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(80, 80);
        ctx.lineTo(80 + x, 80 + y);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(80 + x, 80 + y);
        for (let d of [-0.5, 0.5])
          ctx.lineTo(
            80 + x - tip * Math.cos(s + d),
            80 + y - tip * Math.sin(s + d),
          );
        ctx.fill();
        let angle = s;
        const reach = Math.max(34, length + 15);
        for (let n = 0; n < 7; n++) {
          const px = 80 + reach * Math.cos(angle);
          const py = 80 + reach * Math.sin(angle);
          if (!labels.some((l) => Math.hypot(l.px - px, l.py - py) < 22)) {
            labels.push({ j, px, py });
            break;
          }
          angle = s + (n % 2 ? -1 : 1) * (1 + Math.floor(n / 2)) * 0.39;
        }
      }
      ctx.fillStyle = axisInk;
      for (const { j, px, py } of labels) ctx.fillText("abc"[j], px, py);
      ctx.beginPath();
      ctx.arc(80, 80, endOn == null ? 5 : 15, 0, 2 * Math.PI);
      if (endOn != null) ctx.fillStyle = hues[endOn];
      ctx.fill();
      if (endOn != null) {
        ctx.fillStyle = style.colorScheme === "light" ? "#fff" : "#0e1520";
        ctx.fillText("abc"[endOn], 80, 80);
      }
    };
    // Count the padding already supplied by fit before reserving room
    // for the bottom axis controls and element legend.
    const footer =
      Math.min(
        h * 0.14,
        Math.max(0, axis.current.clientHeight - 6 - 0.065 * h),
      ) * dpr;
    const paint = () => {
      if (dirty) {
        rot = rotation.current;
        box = fit(g.poly?.fit ?? g, rot, el.width, el.height - footer, p.cell);
        box[0] *= zoom.current;
        if (footer) box[2] -= footer / (2 * box[0]);
        axes();
        dirty = false;
      }
      eng.current.draw(
        g,
        mode,
        rot,
        box,
        {
          ...p,
          size:
            p.radius *
            (p.style === "Space filling"
              ? 2.04
              : p.style === "Points"
                ? 0.48
                : 1),
        },
        tick.current,
      );
    };
    const animate = !!(p.play && mode && p.amplitude && p.speed);
    const schedule = () => {
      if (!raf && !document.hidden && inView && (animate || dirty))
        raf = requestAnimationFrame(step);
    };
    const step = (now) => {
      raf = undefined;
      if (document.hidden || !inView) return;
      const advance = animate && now - last >= (eng.current.gpu ? 14 : 32);
      if (advance) {
        tick.current += Math.min(80, now - last) * 0.004 * p.speed;
        last = now;
      }
      if (advance || dirty) paint();
      schedule();
    };
    const sync = () => {
      cancelAnimationFrame(raf);
      raf = undefined;
      last = performance.now();
      schedule();
    };
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    observer.observe(el);
    document.addEventListener("visibilitychange", sync);
    const orient = (frame, index = null) => {
      rotation.current = frame;
      setAligned(index);
      zoom.current = 1;
      dirty = true;
      paint();
    };
    const reset = (v = initial) => orient(camera(...v));
    const move = (e) => {
      if (!drag) return;
      const dx = e.clientX - drag[0],
        dy = e.clientY - drag[1];
      if (!dx && !dy) return;
      rotation.current = dragView(rotation.current, dx * 0.009, dy * 0.009);
      setAligned(null);
      drag = [e.clientX, e.clientY];
      dirty = true;
      schedule();
    };
    const wheel = (e) => {
      e.preventDefault();
      zoom.current = Math.max(
        0.35,
        Math.min(5, zoom.current * Math.exp(-0.001 * e.deltaY)),
      );
      dirty = true;
      schedule();
    };
    el.onpointerdown = (e) => {
      el.setPointerCapture(e.pointerId);
      drag = [e.clientX, e.clientY];
    };
    el.onpointermove = move;
    el.onlostpointercapture = () => (drag = null);
    el.ondblclick = () => reset();
    el.addEventListener("wheel", wheel, { passive: false });
    api.current = {
      reset,
      align: (index) => orient(viewAlong(lattice, index), index),
      canvas: el,
      gpu: eng.current.gpu,
      bondCount: (g.poly?.fit ?? g).bonds.length / 2,
      scene: () => ({
        g,
        rot: rotation.current,
        zoom: zoom.current,
        phase: tick.current,
        p,
        mode,
      }),
    };
    // Let the dispersion reach the browser before issuing large WebGL draws.
    if (!document.hidden && inView) dirty = true;
    schedule();
    return () => {
      api.current = null;
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      cancelAnimationFrame(raf);
      el.removeEventListener("wheel", wheel);
    };
  }, [w, h, g, mode, p, api, initial, lattice, directions]);
  const warning = (g.poly?.fit ?? g).bondWarning;
  return (
    <div ref={holder} className="viewport">
      <canvas
        ref={canvas}
        className="scene"
        data-atoms={g.n}
        data-cell={p.conventional ? "Conventional" : "Input"}
        data-edges={p.cell ? g.edges.length / 6 : 0}
        data-color-scheme={p.scheme}
        data-bonds={
          p.bonds && p.style === "Ball and stick"
            ? (g.poly?.fit ?? g).bonds.length / 2
            : 0
        }
        aria-label="Drag to rotate, scroll to zoom, double-click to reset"
      />
      <div className="axisViews">
        <canvas
          ref={axis}
          className="axis"
          width="160"
          height="160"
          aria-hidden="true"
        />
        <div
          className="axisButtons"
          role="group"
          aria-label="View along lattice axis"
        >
          {["a", "b", "c"].map((axisName, index) => (
            <button
              type="button"
              key={axisName}
              aria-pressed={aligned === index}
              aria-label={"View along " + axisName}
              title={
                "View along " +
                axisName +
                " · " +
                ["[100]", "[010]", "[001]"][index]
              }
              onClick={() => api.current?.align(index)}
            >
              {axisName}
            </button>
          ))}
        </div>
      </div>
      <div className="species">
        {g.types.map((t) => (
          <span key={t}>
            <i style={{ "--element": g.colors[t] }} />
            {t}
          </span>
        ))}
      </div>
      {nearest && (
        <button
          type="button"
          className="nearestHint"
          onClick={showNearest}
          title="Show the shortest visible contacts. This only changes the display cutoff."
        >
          Show nearest {nearest.left}–{nearest.right} ·{" "}
          {nearest.nearest.toFixed(3)} Å
        </button>
      )}
      {!nearest && (warning || g.poly || !m.vectors || g.n > bondLimit) && (
        <small className="notice">
          {warning
            ? warning
            : g.poly
              ? g.poly.warning ||
                g.poly.center +
                  " · " +
                  g.poly.count +
                  (g.poly.count === 1 ? " polyhedron" : " polyhedra")
              : !m.vectors
                ? "Static structure · no eigenvectors"
                : "Large cell · bonds hidden"}
        </small>
      )}
    </div>
  );
}
