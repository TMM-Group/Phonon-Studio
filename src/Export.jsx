import { recordMode } from "./recordMode.js";
import React, { useState, useRef, useEffect, useMemo } from "react";
import CrystalExport from "./CrystalExport.jsx";
import { Plot, themes } from "./Chart.jsx";
import { credit } from "./catalog.js";
import { frequencyCSV } from "./data.js";
import { Download, Copy, Check } from "lucide-react";
function save(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
const utf8 = (s) => new TextEncoder().encode(s);
const word = (n) => new Uint8Array([n >>> 24, n >>> 16, n >>> 8, n]);
function chunk(type, data) {
  const v = new Uint8Array([...utf8(type), ...data]);
  let c = -1;
  for (const b of v) {
    c ^= b;
    for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return new Blob([word(data.length), v, word(~c)]);
}
async function png(canvas, cite, dpi) {
  const blob = await new Promise((res, rej) =>
    canvas.toBlob((b) =>
      b
        ? res(b)
        : rej(Error("Canvas too large. Select a smaller export size.")),
    ),
  );
  const a = new DataView(await blob.arrayBuffer()),
    out = [blob.slice(0, 33)];
  const ppm = word(Math.round(dpi / 0.0254));
  out.push(
    chunk("pHYs", [...ppm, ...ppm, 1]),
    chunk("iTXt", utf8("Description\0\0\0\0\0" + cite)),
  );
  for (let p = 33; p < a.byteLength;) {
    const n = a.getUint32(p) + 12;
    if (a.getUint32(p + 4) !== 0x70485973) out.push(blob.slice(p, p + n));
    p += n;
  }
  return new Blob(out, { type: "image/png" });
}
export default function Export({
  m,
  s,
  api,
  unit,
  Select,
  Toggle,
  Range,
  p,
  selection,
  vector,
}) {
  const ref = useRef(),
    capture = useRef(null);
  useEffect(() => () => capture.current?.abort(), []);
  // Capture once on entry, even when the user visits Dispersion first.
  // A selected eigenvector may still be arriving from the worker.
  const [snapshot] = useState(() => api.current?.scene());
  const scene = useMemo(
    () => snapshot && { ...snapshot, mode: vector },
    [snapshot, vector],
  );
  const [axes, setAxes] = useState(true);
  const [arrows, show] = useState(() => !!(m.vectors && p.vectors));
  const [kind, choose] = useState("Dispersion"),
    [fmt, format] = useState("SVG"),
    [theme, style] = useState("Journal"),
    [width, size] = useState("90 mm"),
    [density, res] = useState("600 dpi"),
    [error, fail] = useState(""),
    [busy, work] = useState(false),
    [copied, mark] = useState(false);
  const mm = parseInt(width),
    dpi = parseInt(density),
    pixels = Math.round((dpi * mm) / 25.4),
    w = mm === 90 ? 720 : 1000,
    h = mm === 90 ? 505 : 595;
  const crystal = kind === "Mode GIF" || kind === "Crystal image",
    plot = kind === "Dispersion",
    cite = credit(s, m),
    base =
      (s.formula || "phonons").replace(/[^\w-]/g, "") +
      "-" +
      (s.model ? s.model + "-" + s.strain + "pct" : s.id || s.source) +
      "-" +
      kind.split(" ")[0].toLowerCase();
  async function exportFile() {
    fail("");
    work(true);
    try {
      if (kind === "Data table") {
        save(new Blob([frequencyCSV(m)], { type: "text/csv" }), base + ".csv");
      } else if (kind === "Citation") {
        save(new Blob([cite + "\n"], { type: "text/plain" }), base + ".txt");
      } else if (kind === "Mode video") {
        const controller = new AbortController();
        capture.current = controller;
        const movie = await recordMode(
          { ...scene, p: { ...scene.p, vectors: arrows } },
          { axes, signal: controller.signal },
        );
        if (!controller.signal.aborted) save(movie, base + ".webm");
      } else {
        const el = ref.current.querySelector("svg").cloneNode(true);
        const desc = document.createElementNS(el.namespaceURI, "desc");
        desc.textContent = cite;
        el.prepend(desc);
        el.setAttribute("width", mm + "mm");
        el.setAttribute("height", (mm * h) / w + "mm");
        const blob = new Blob([new XMLSerializer().serializeToString(el)], {
          type: "image/svg+xml;charset=utf-8",
        });
        if (fmt === "SVG") save(blob, base + ".svg");
        if (fmt === "PNG") {
          const url = URL.createObjectURL(blob),
            img = new Image();
          img.src = url;
          await img.decode();
          const canvas = document.createElement("canvas");
          canvas.width = pixels;
          canvas.height = Math.round((h / w) * pixels);
          canvas
            .getContext("2d")
            .drawImage(img, 0, 0, canvas.width, canvas.height);
          URL.revokeObjectURL(url);
          save(await png(canvas, cite, dpi), base + ".png");
        }
        if (fmt === "PDF") {
          const [{ jsPDF }] = await Promise.all([
            import("jspdf"),
            import("svg2pdf.js"),
          ]);
          const points = (mm / 25.4) * 72;
          const pdf = new jsPDF({
            orientation: "landscape",
            unit: "pt",
            format: [points, (points * h) / w],
            compress: true,
          });
          const bytes = await (await fetch("./plot.ttf")).arrayBuffer();
          pdf.addFileToVFS(
            "Plot.ttf",
            btoa(String.fromCharCode(...new Uint8Array(bytes))),
          );
          pdf.addFont("Plot.ttf", "DejaVu Sans", "normal");
          pdf.setProperties({
            title: base,
            subject: cite,
            creator: "Phonon Studio",
          });
          el.setAttribute("width", w);
          el.setAttribute("height", h);
          await pdf.svg(el, {
            x: 0,
            y: 0,
            width: points,
            height: (points * h) / w,
          });
          save(pdf.output("blob"), base + ".pdf");
        }
      }
    } catch (e) {
      if (e.name !== "AbortError") fail(e.message);
    } finally {
      capture.current = null;
      work(false);
    }
  }
  const options = ["Dispersion", "Data table", "Citation"];
  if (m.types.length) options.splice(1, 0, "Crystal image");
  if (m.vectors) options.splice(2, 0, "Mode GIF");
  if (m.vectors && window.MediaRecorder?.isTypeSupported("video/webm"))
    options.push("Mode video");
  return (
    <>
      <div className="field">
        Content
        <Select
          label="Content"
          value={kind}
          disabled={busy}
          options={options}
          set={(v) => {
            fail("");
            choose(v);
            style("Journal");
          }}
        />
      </div>
      {crystal && (
        <CrystalExport
          key={kind}
          animated={kind === "Mode GIF"}
          {...{
            scene,
            axes,
            setAxes,
            arrows,
            show,
            m,
            selection,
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
          }}
        />
      )}
      {plot && (
        <div className="preview" ref={ref}>
          <Plot
            m={m}
            theme={theme}
            width={w}
            height={h}
            unit={unit}
            print
            weight={mm === 90 ? 2 : 1.8}
            fonts={mm === 90 ? 22 : 17}
          />
        </div>
      )}
      {plot && (
        <div className="field">
          Format
          <Select
            label="Format"
            value={fmt}
            set={format}
            options={["SVG", "PDF", "PNG"]}
          />
        </div>
      )}
      {plot && (
        <>
          <div className="field">
            Style
            <Select
              label="Figure style"
              value={theme}
              options={Object.keys(themes)}
              set={style}
            />
          </div>
          <div className="field">
            Print width
            <Select
              label="Print width"
              value={width}
              options={["90 mm", "180 mm"]}
              set={(v) => {
                size(v);
                if (v === "180 mm" && dpi === 1200) res("600 dpi");
              }}
            />
          </div>
          {fmt === "PNG" && (
            <div className="field">
              Resolution · {pixels} px
              <Select
                label="Resolution"
                value={density}
                options={[
                  "300 dpi",
                  "600 dpi",
                  ...(mm === 90 ? ["1200 dpi"] : []),
                ]}
                set={res}
              />
            </div>
          )}
        </>
      )}
      {kind === "Mode video" && (
        <>
          <div className="field exportLayers">
            <Toggle
              label="Lattice axes"
              on={axes}
              set={setAxes}
              disabled={busy}
            />
            <Toggle
              label="Displacement arrows"
              on={arrows}
              set={show}
              disabled={busy}
            />
          </div>
          <p>
            Record 5 seconds of the current mode as WebM. Leave this window
            active during capture.
          </p>
        </>
      )}
      {kind === "Data table" && (
        <p>
          CSV with path distance, one THz column per branch and a final segment
          index. Plot each segment separately to preserve path breaks.
        </p>
      )}
      <details open={kind === "Citation"}>
        <summary>Data attribution</summary>
        <p>{cite}</p>
      </details>
      {error && <p role="alert">{error}</p>}
      <div className="exportBtns">
        <button
          className="btn outline"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(cite);
              mark(true);
            } catch {
              fail("Select the text under Data attribution to copy it.");
            }
          }}
        >
          {copied ? <Check /> : <Copy />}
          {copied ? "Copied" : "Copy citation"}
        </button>
        {!crystal && (
          <button
            className="btn primary"
            disabled={busy || (kind === "Mode video" && !scene?.mode)}
            onClick={exportFile}
          >
            <Download />
            {busy
              ? "Preparing…"
              : "Download " +
                (plot
                  ? fmt
                  : {
                      "Data table": "CSV",
                      "Mode video": "WebM",
                      Citation: "TXT",
                    }[kind])}
          </button>
        )}
      </div>
    </>
  );
}
