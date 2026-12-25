import React, { useRef, useEffect, useMemo } from "react";
import { geometry, modes, camera, fit, palette } from "./crystal.js";
import { renderer } from "./render.js";
import { useSize } from "./Chart.jsx";
const view = [1.137, -0.054, 0.76];
export default function Crystal({ m, vector, selection, p, api }) {
  const holder = useRef(),
    canvas = useRef(),
    axis = useRef(),
    eng = useRef(),
    angle = useRef([...view]),
    zoom = useRef(1),
    tick = useRef(0);
  const [w, h] = useSize(holder);
  const g = useMemo(() => geometry(m, p.reps, p.cutoff), [m, p.reps, p.cutoff]);
  const u = useMemo(
    () => modes(g, vector, m.q[selection.i]),
    [g, vector, selection.i, m],
  );
  useEffect(() => {
    const engine = renderer(canvas.current);
    eng.current = engine;
    return () => engine.dispose();
  }, []);
  useEffect(() => {
    let raf,
      last = 0,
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
        ? ["#be374a", "#2255bd", "#007a60"]
        : ["#fe7984", "#559ffc", "#56ecc6"];
    const axes = () => {
      const ctx = axis.current.getContext("2d");
      ctx.clearRect(0, 0, 160, 160);
      ctx.font = "600 22px sans-serif";
      ctx.textAlign = "center";
      for (let j of [0, 1, 2].sort((a, b) => rot[2][a] - rot[2][b])) {
        const x = rot[0][j] * 51,
          y = -rot[1][j] * 51;
        const s = Math.atan2(y, x);
        ctx.strokeStyle = ctx.fillStyle = hues[j];
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(75, 87);
        ctx.lineTo(75 + x, 87 + y);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(75 + x, 87 + y);
        for (let d of [-0.5, 0.5])
          ctx.lineTo(
            75 + x - 14 * Math.cos(s + d),
            87 + y - 14 * Math.sin(s + d),
          );
        ctx.fill();
        ctx.fillStyle = axisInk;
        ctx.fillText(
          "xyz"[j],
          75 + x + 13 * Math.cos(s),
          94 + y + 13 * Math.sin(s),
        );
      }
      ctx.beginPath();
      ctx.arc(75, 87, 6, 0, 7);
      ctx.fill();
    };
    const paint = () => {
      if (dirty) {
        rot = camera(...angle.current);
        box = fit(g, rot, el.width, el.height, p.cell);
        box[0] *= zoom.current;
        axes();
        dirty = false;
      }
      eng.current.draw(
        g,
        u,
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
    const step = (now) => {
      if (!document.hidden && p.play && vector) {
        if (now - last >= (eng.current.gpu ? 14 : 32)) {
          tick.current += Math.min(80, now - last) * 0.004 * p.speed;
          last = now;
          paint();
        }
      }
      if (p.play && vector) raf = requestAnimationFrame(step);
    };
    const reset = (v = view) => {
      angle.current = [...v];
      zoom.current = 1;
      dirty = true;
      paint();
    };
    const move = (e) => {
      if (!drag) return;
      angle.current[0] += (e.clientX - drag[0]) * 0.009;
      angle.current[1] += (e.clientY - drag[1]) * 0.009;
      drag = [e.clientX, e.clientY];
      dirty = true;
      paint();
    };
    const wheel = (e) => {
      e.preventDefault();
      zoom.current = Math.max(
        0.35,
        Math.min(5, zoom.current * Math.exp(-0.001 * e.deltaY)),
      );
      dirty = true;
      paint();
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
      canvas: el,
      gpu: eng.current.gpu,
      bondCount: g.bonds.length / 2,
      image: (width, bg) => {
        try {
          const dst = document.createElement("canvas");
          dst.width = width;
          dst.height = Math.round((width * h) / w);
          size(dst.width, dst.height);
          paint();
          const c = dst.getContext("2d");
          if (bg) {
            c.fillStyle = bg;
            c.fillRect(0, 0, dst.width, dst.height);
          }
          c.drawImage(el, 0, 0);
          return dst;
        } finally {
          normal();
          paint();
        }
      },
    };
    paint();
    step(performance.now());
    return () => {
      api.current = null;
      cancelAnimationFrame(raf);
      el.removeEventListener("wheel", wheel);
    };
  }, [w, h, g, u, p, vector, api]);
  return (
    <div ref={holder} className="viewport">
      <canvas
        ref={canvas}
        className="scene"
        aria-label="Drag to rotate, scroll to zoom, double-click to reset"
      />
      <canvas ref={axis} className="axis" width="160" height="160" />
      <div className="species">
        {g.types.map((t, i) => (
          <span key={t}>
            <i style={{ "--element": palette[i % palette.length] }} />
            {t}
          </span>
        ))}
      </div>
      {(!m.vectors || g.n > 24000) && (
        <small className="notice">
          {!m.vectors
            ? "Static structure · no eigenvectors"
            : "Large cell · bonds hidden"}
        </small>
      )}
    </div>
  );
}
