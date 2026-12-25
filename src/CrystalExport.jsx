import React, { useEffect, useRef, useMemo, useState } from "react";
import { Download } from "lucide-react";
import { bestPhase, createFigure, crystalSVG, encodeCycle } from "./figure.js";

const colors = {
  Crimson: "#cf183f",
  Blue: "#135de2",
  Amber: "#ffab19",
  Black: "#111928",
  White: "#ffffff",
};
const backgrounds = {
  Journal: "#ffffff",
  Studio: "#0d141e",
  Transparent: null,
};

export default function CrystalExport({
  api,
  vector,
  m,
  selection,
  animated,
  Select,
  Toggle,
  Range,
  save,
  png,
  cite,
  base,
  busy,
  work,
  fail,
}) {
  const [fmt, format] = useState("PNG"),
    [style, theme] = useState("Journal"),
    [width, size] = useState("90 mm"),
    [density, dpi] = useState("600 dpi"),
    [gifWidth, gifSize] = useState("1280 px"),
    [frames, setFrames] = useState("24"),
    [arrows, show] = useState(!!m.vectors),
    [ink, setInk] = useState("Crimson"),
    [length, setLength] = useState(1.25),
    [angle, setAngle] = useState(null),
    [count, setCount] = useState(null),
    [progress, report] = useState(0);
  const preview = useRef(null),
    task = useRef(null);
  const scene = useMemo(() => {
    const current = api.current?.scene();
    return current ? { ...current, mode: vector } : null;
  }, [api, vector]);
  const phaseAuto = useMemo(
    () => (scene ? bestPhase(scene.g, scene.rot, scene.mode) : 0),
    [scene],
  );
  const phase = angle ?? phaseAuto;
  const options = useMemo(
    () => ({
      background: backgrounds[style],
      color: colors[ink],
      arrows,
      length,
      animated,
    }),
    [style, ink, arrows, length, animated],
  );
  const mm = parseInt(width),
    resolution = parseInt(density),
    pixels = animated
      ? parseInt(gifWidth)
      : Math.round((mm * resolution) / 25.4);
  const waiting = !scene || (!!m.vectors && !vector);
  const settings = useRef(null);
  useEffect(() => {
    if (waiting) return;
    let figure;
    try {
      figure = createFigure(scene, 640, options);
      settings.current = figure;
    } catch (e) {
      fail(e.message);
    }
    return () => {
      figure?.dispose();
      settings.current = null;
    };
  }, [scene, options, waiting, fail]);
  useEffect(() => {
    if (!settings.current) return;
    try {
      const { canvas, count } = settings.current.frame(phase);
      const view = preview.current.getContext("2d");
      view.clearRect(0, 0, 640, 480);
      view.drawImage(canvas, 0, 0);
      setCount(count);
    } catch (e) {
      fail(e.message);
    }
  }, [scene, options, phase, waiting, fail]);
  useEffect(() => () => task.current?.abort(), []);
  async function download() {
    const controller = new AbortController();
    task.current = controller;
    work(true);
    fail("");
    report(0);
    let figure;
    try {
      figure = createFigure(scene, pixels, options);
      const { i, b } = selection;
      const description =
        cite +
        (m.vectors
          ? " q = (" +
            m.q[i].join(", ") +
            "), branch " +
            (b + 1) +
            ", phase " +
            phase +
            " degrees."
          : " Static crystal.") +
        (arrows
          ? " Arrows show projected displacements in relative units."
          : "");
      const filename =
        base + (m.vectors ? "-q" + (i + 1) + "-b" + (b + 1) : "");
      const result = animated
        ? await encodeCycle(figure, phase, +frames, controller.signal, report)
        : figure.frame(phase, fmt === "SVG");
      const blob = animated
        ? result
        : fmt === "SVG"
          ? crystalSVG(result, mm, description)
          : await png(result.canvas, description, resolution);
      if (!controller.signal.aborted)
        save(blob, filename + (animated ? ".gif" : "." + fmt.toLowerCase()));
    } catch (e) {
      if (!controller.signal.aborted) fail(e.message);
    } finally {
      figure?.dispose();
      task.current = null;
      work(false);
    }
  }
  const invisible = arrows && count === 0;
  return (
    <>
      <fieldset className="figureOptions" disabled={busy}>
        <div
          className="modePreview"
          style={{ backgroundColor: options.background ?? "var(--input)" }}
        >
          <canvas
            width="640"
            height="480"
            aria-label="Crystal export preview"
            ref={preview}
          />
          <small>
            {pixels} × {Math.round(pixels * 0.75)} px
          </small>
        </div>
        {animated ? (
          <>
            <div className="field">
              GIF width
              <Select
                label="GIF width"
                options={["800 px", "1280 px", "1920 px"]}
                value={gifWidth}
                set={gifSize}
              />
            </div>
            <div className="field">
              Frames per cycle
              <Select
                label="Frames per cycle"
                options={["16", "24", "32", "40"]}
                value={frames}
                set={setFrames}
              />
            </div>
          </>
        ) : (
          <>
            <div className="field">
              Format
              <Select
                label="Format"
                options={["PNG", "SVG"]}
                value={fmt}
                set={format}
              />
            </div>
            <div className="field">
              Print width
              <Select
                label="Print width"
                options={["90 mm", "180 mm"]}
                value={width}
                set={(v) => {
                  size(v);
                  if (v === "180 mm" && resolution === 1200) dpi("600 dpi");
                }}
              />
            </div>
            <div className="field">
              Resolution
              <Select
                label="Resolution"
                options={
                  mm === 90
                    ? ["300 dpi", "600 dpi", "1200 dpi"]
                    : ["300 dpi", "600 dpi"]
                }
                value={density}
                set={dpi}
              />
            </div>
          </>
        )}
        <div className="field">
          Background
          <Select
            label="Figure style"
            options={Object.keys(backgrounds).filter(
              (v) => !animated || v !== "Transparent",
            )}
            value={style}
            set={theme}
          />
        </div>
        {m.vectors && (
          <>
            <div className="field">
              <Toggle label="Displacement arrows" on={arrows} set={show} />
              {arrows && (
                <Select
                  label="Arrow color"
                  options={Object.keys(colors)}
                  value={ink}
                  set={setInk}
                />
              )}
            </div>
            {arrows && (
              <div className="field">
                Arrow scale
                <Range
                  label="Arrow scale"
                  min={0.25}
                  max={3}
                  step={0.05}
                  value={length}
                  set={setLength}
                />
                <b>{length.toFixed(2)}×</b>
              </div>
            )}
            {(arrows || animated) && (
              <div className="field">
                <button
                  className="inline"
                  title="Use the strongest projected phase"
                  onClick={() => setAngle(null)}
                >
                  Auto phase
                </button>
                <Range
                  label="Phase in degrees"
                  min={0}
                  max={360}
                  step={1}
                  value={phase}
                  set={setAngle}
                />
                <b>{phase}°</b>
              </div>
            )}
          </>
        )}
      </fieldset>
      {waiting ? (
        <p role="status">Waiting for the selected mode…</p>
      ) : invisible ? (
        <p role="alert">
          No visible arrows at this phase. Adjust phase or rotate the crystal.
        </p>
      ) : (
        <p>
          {animated
            ? "One repeating cycle at the current orientation. Motion is illustrative, including for imaginary frequencies."
            : fmt === "SVG"
              ? "Editable arrow paths over a high-resolution PNG crystal layer."
              : "The equilibrium structure is fitted to the frame at the current orientation."}
          {arrows && " Arrows show projected displacements at relative scale."}
        </p>
      )}
      <div className="figureSave">
        {busy && animated ? (
          <button className="btn outline" onClick={() => task.current?.abort()}>
            Cancel
          </button>
        ) : null}
        <button
          className="btn primary"
          disabled={busy || waiting || (invisible && !animated)}
          onClick={download}
        >
          <Download />
          {busy
            ? animated
              ? "Encoding " + progress + " / " + frames
              : "Preparing…"
            : "Download " + (animated ? "GIF" : fmt)}
        </button>
      </div>
    </>
  );
}
