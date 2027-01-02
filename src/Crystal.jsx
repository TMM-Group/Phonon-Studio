import React, { useRef, useEffect, useMemo, useState } from "react";
import { geometry, camera, fit } from "./crystal.js";
import { dragView, viewAlong } from "./axisViews.js";
import { drawCompass } from "./latticeCompass.js";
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
  const holder = useRef(),
    canvas = useRef(),
    axis = useRef(),
    toolbar = useRef(),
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
    const light = getComputedStyle(el).colorScheme === "light";
    // The scene already fits with 7% padding at either edge. Allow for the
    // top controls and bottom key when the viewport is short.
    const inset = (pixels) =>
      Math.min(h * 0.15, Math.max(0, pixels - 0.06 * h)) * dpr;
    const header = inset(toolbar.current.offsetHeight + 5);
    const footer = inset(axis.current.clientHeight - 6);
    const paint = () => {
      if (dirty) {
        rot = rotation.current;
        box = fit(
          g.poly?.fit ?? g,
          rot,
          el.width,
          Math.max(1, el.height - header - footer),
          p.cell,
        );
        box[0] *= zoom.current;
        box[2] += (header - footer) / (2 * box[0]);
        const ctx = axis.current.getContext("2d");
        ctx.clearRect(0, 0, axis.current.width, axis.current.height);
        drawCompass(ctx, lattice, rot, { light });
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
        lattice,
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
  }, [w, h, g, mode, p, api, initial, lattice, nearest]);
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
      <canvas
        ref={axis}
        className="axis"
        width="160"
        height="160"
        aria-hidden="true"
      />
      <div className="axisViews" ref={toolbar}>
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
      <div className="species">
        {g.types.map((t) => (
          <span key={t}>
            <i style={{ "--element": g.colors[t] }} />
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}
