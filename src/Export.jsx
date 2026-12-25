import React, { useState, useRef } from "react";
import { Plot, themes } from "./Chart.jsx";
import { credit } from "./catalog.js";
import { units } from "./data.js";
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
export default function Export({ m, s, api, unit, Select, p, set, selection }) {
  const ref = useRef();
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
  const plot = kind === "Dispersion",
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
        const rows = [
          [
            "distance",
            ...Array.from(
              { length: m.nb },
              (_, j) => "band_" + (j + 1) + "_THz",
            ),
          ].join(","),
        ];
        for (let i = 0; i < m.q.length; i++)
          rows.push(
            [m.x[i], ...m.freq.slice(i * m.nb, (i + 1) * m.nb)].join(","),
          );
        save(new Blob([rows.join("\n")], { type: "text/csv" }), base + ".csv");
      } else if (kind === "Citation") {
        save(new Blob([cite + "\n"], { type: "text/plain" }), base + ".txt");
      } else if (kind === "Mode video") {
        const canvas = api.current.canvas;
        const stream = canvas.captureStream(30);
        const recorder = new MediaRecorder(stream, {
          mimeType: "video/webm",
          videoBitsPerSecond: 8500000,
        });
        const parts = [];
        recorder.ondataavailable = (e) => parts.push(e.data);
        const result = new Promise((ok, no) => {
          recorder.onstop = () => ok(new Blob(parts, { type: "video/webm" }));
          recorder.onerror = no;
        });
        recorder.start();
        set("play", true);
        await new Promise((r) => setTimeout(r, 5000));
        recorder.stop();
        stream.getTracks().forEach((t) => t.stop());
        set("play", p.play);
        save(await result, base + ".webm");
      } else if (!plot) {
        const c = api.current.image(
          pixels,
          theme === "Transparent" ? null : themes[theme][0],
        );
        save(
          await png(
            c,
            cite +
              (m.vectors
                ? " q=" +
                  m.q[selection.i].join(",") +
                  " mode " +
                  (selection.b + 1)
                : " Static crystal structure."),
            dpi,
          ),
          base + ".png",
        );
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
      fail(e.message);
    } finally {
      work(false);
    }
  }
  const options = ["Dispersion", "Data table", "Citation"];
  if (m.types.length) options.splice(1, 0, "Crystal image");
  if (m.vectors && window.MediaRecorder?.isTypeSupported("video/webm"))
    options.push("Mode video");
  return (
    <>
      <div className="field">
        Content
        <Select
          label="Content"
          value={kind}
          options={options}
          set={(v) => {
            choose(v);
            style("Journal");
          }}
        />
      </div>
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
      {(plot || kind === "Crystal image") && (
        <>
          <div className="field">
            Style
            <Select
              label="Figure style"
              value={theme}
              options={
                plot
                  ? Object.keys(themes)
                  : ["Journal", "Studio", "Transparent"]
              }
              set={style}
            />
          </div>
          <div className="field">
            Print width
            <Select
              label="Print width"
              value={width}
              options={["90 mm", "180 mm"]}
              set={size}
            />
          </div>
          {(!plot || fmt === "PNG") && (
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
        <p>
          Record 5 seconds of the current mode as WebM. Leave this window active
          during capture.
        </p>
      )}
      {kind === "Data table" && (
        <p>
          CSV with source path distance and one column per branch, in THz. Keep
          the citation with your data.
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
        <button className="btn primary" disabled={busy} onClick={exportFile}>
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
                    "Crystal image": "PNG",
                  }[kind])}
        </button>
      </div>
    </>
  );
}
