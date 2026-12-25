import React, { useEffect, useState, useMemo, useRef } from "react";
import { FileDown, Upload, ArrowDown, ExternalLink } from "lucide-react";
import { units } from "./data.js";
import { credit, subscript, repo } from "./catalog.js";
import { models } from "./potentials.js";
import {
  checkScan,
  buildMode,
  lowestImaginary,
  imaginaryThreshold,
  readEnergies,
} from "./frozen.js";
import examples, { matchesReference } from "./frozenExamples.js";
import "./frozen.css";
import LiveEnergy from "./LiveEnergy.jsx";

function save(body, type, name) {
  const href = URL.createObjectURL(new Blob([body], { type }));
  const a = document.createElement("a");
  a.href = href;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 30000);
}
const pretty = (x) => Number(x.toPrecision(5));
function Index({ name, limit, value, change }) {
  const [text, edit] = useState(String(value));
  useEffect(() => edit(String(value)), [value]);
  return (
    <label>
      {name}
      <input
        type="number"
        min="1"
        max={limit}
        step="1"
        value={text}
        onBlur={() => edit(String(value))}
        onChange={(e) => {
          const v = e.target.value;
          edit(v);
          if (Number.isInteger(+v) && +v >= 1 && +v <= limit) change(+v);
        }}
      />
    </label>
  );
}
function Curve({ rows, title, onClear, tag, description }) {
  const min = Math.min(...rows.map((r) => r[1]));
  const zero = rows.find((r) => Math.abs(r[0]) < 1e-10);
  const ref = zero?.[1] ?? min;
  const all = rows.map(([a, e]) => [a, 1000 * (e - ref)]);
  // Show the sampled neighborhood of the reference when the outer points
  // compress a shallow well. Keep both flanks, with no smoothing or fitting.
  const [zoom, focus] = useState(false);
  const svgRef = useRef(null);
  const first = all.findIndex((r) => r[1] <= 0);
  const last = all.findLastIndex((r) => r[1] <= 0);
  const near = all.slice(Math.max(first - 1, 0), last + 2);
  const canFocus =
    zero && min < ref - 1e-10 && near.length >= 5 && near.length < all.length;
  const points = zoom && canFocus ? near : all;
  const xx = points.map((r) => r[0]),
    yy = points.map((r) => r[1]);
  const left = xx[0],
    right = xx.at(-1),
    low = Math.min(...yy),
    high = Math.max(...yy);
  const pad = Math.max((high - low) * 0.1, 1e-7);
  const x = (t) => 61 + (409 * (t - left)) / (right - left),
    y = (e) => 167 - (143 * (e - low + pad)) / (high - low + 2 * pad);
  const [selected, hover] = useState(null);
  const chosen = points[selected] ?? points[yy.indexOf(low)];
  function saveSVG() {
    const graph = svgRef.current.cloneNode(true);
    graph.setAttribute("width", "120mm");
    graph.setAttribute("height", "52.41mm");
    graph.setAttribute("font-family", "Arial, Helvetica, sans-serif");
    graph.removeChild(graph.lastElementChild);
    const desc = document.createElementNS("http://www.w3.org/2000/svg", "desc");
    desc.textContent = [
      title,
      description,
      zero ? "Relative to A = 0" : "Relative to sampled minimum",
      zoom ? "Low-energy interval" : "Full scan",
    ].join(" · ");
    graph.prepend(desc);
    const colors = {
      sub: "#202938",
      grid: "#dbe1e7",
      muted: "#566273",
      mint: "#007874",
    };
    for (const el of graph.querySelectorAll("[fill], [stroke]")) {
      for (const attr of ["fill", "stroke"]) {
        const key = el.getAttribute(attr)?.match(/^var\(--(\w+)\)$/)?.[1];
        if (colors[key]) el.setAttribute(attr, colors[key]);
      }
    }
    save(
      new XMLSerializer().serializeToString(graph),
      "image/svg+xml",
      tag + (zoom ? "-detail" : "") + ".svg",
    );
  }
  return (
    <section className="fzCurve">
      <div className="fzHeading">
        <h3>{title}</h3>
        <button className="inline" onClick={saveSVG}>
          Save SVG
        </button>
        <button
          className="inline"
          onClick={() =>
            save(
              "amplitude_A,energy_eV\n" +
                rows.map((r) => r.join(",")).join("\n") +
                "\n",
              "text/csv",
              tag + ".csv",
            )
          }
        >
          Save CSV
        </button>
        {onClear && (
          <button className="inline" onClick={onClear}>
            Clear
          </button>
        )}
      </div>
      <svg
        ref={svgRef}
        viewBox="0 0 490 214"
        role="img"
        aria-label="Relative supercell energy in meV versus displacement in angstrom"
        onPointerLeave={() => hover(null)}
        onPointerMove={(e) => {
          const svg = e.currentTarget,
            pt = svg.createSVGPoint();
          pt.x = e.clientX;
          pt.y = e.clientY;
          const target = pt.matrixTransform(svg.getScreenCTM().inverse()).x;
          hover(
            xx.reduce(
              (i, v, k) =>
                Math.abs(x(v) - target) < Math.abs(x(xx[i]) - target) ? k : i,
              0,
            ),
          );
        }}
      >
        <g fill="var(--sub)" fontSize="13">
          {(high === low ? [low] : [low, (low + high) / 2, high]).map(
            (v, i) => (
              <g key={i}>
                <path d={"M61 " + y(v) + "H470"} stroke="var(--grid)" />
                <text x={55} y={y(v) + 4} textAnchor="end">
                  {Number(v.toPrecision(3))}
                </text>
              </g>
            ),
          )}
          <path d="M61 19V167H470" stroke="var(--muted)" fill="none" />
          {zero && (
            <path
              d={"M" + x(0) + " 24V167M61 " + y(0) + "H470"}
              stroke="var(--muted)"
              strokeDasharray="4 4"
            />
          )}
          {[0, 1, 2, 3, 4].map((t) => (
            <text key={t} x={61 + (409 * t) / 4} y={185} textAnchor="middle">
              {Number((left + ((right - left) * t) / 4).toPrecision(4))}
            </text>
          ))}
          <text x={265} y={207} textAnchor="middle">
            Displacement (Å)
          </text>
          <text x={61} y={13} fontSize={12}>
            ΔE (meV / supercell)
          </text>
        </g>
        <polyline
          fill="none"
          stroke="var(--mint)"
          strokeWidth={2}
          points={points.map(([a, e]) => x(a) + "," + y(e)).join(" ")}
        />
        {points.map(([a, e], i) => (
          <circle key={i} cx={x(a)} cy={y(e)} r={2.7} fill="var(--mint)" />
        ))}
        <circle
          cx={x(chosen[0])}
          cy={y(chosen[1])}
          r={5}
          stroke="var(--pick)"
          strokeWidth="2.5"
          fill="var(--raised)"
        />
      </svg>
      <p className="fzReading">
        {selected === null ? "Sampled minimum" : "Sample"} · {pretty(chosen[0])}{" "}
        Å · {pretty(chosen[1])} meV
        <span>
          {zero ? "Relative to A = 0" : "Relative to sampled minimum"}
        </span>
      </p>
      {canFocus && (
        <button
          className="inline fzZoom"
          aria-pressed={zoom}
          onClick={() => {
            hover(null);
            focus(!zoom);
          }}
        >
          {zoom ? "Show full scan" : "Zoom in near the minima"}
        </button>
      )}
    </section>
  );
}

function matchingExample(m, s, i, b, u, phase, grid) {
  const ref = examples[s.model];
  if (
    !ref ||
    s.source !== "ML" ||
    s.formula !== "BaTiO3" ||
    s.strain !== 0 ||
    i !== 0 ||
    b !== 0 ||
    phase !== 0 ||
    !grid ||
    !u ||
    Math.abs(m.freq[0] - ref.frequency) > 1e-6
  )
    return null;
  if (!matchesReference(buildMode(m, m.q[i], u, phase), ref)) return null;
  const rows = grid.map((a) => [a, ref.energy[Math.round(a * 100) + 25]]);
  return rows.every(
    ([a, e]) =>
      Number.isFinite(e) && Math.abs(a * 100 - Math.round(a * 100)) < 1e-9,
  )
    ? rows
    : null;
}

function Scan({ m, s, selection, vector, select, unit }) {
  const { i, b } = selection,
    q = m.q[i],
    f = m.freq[i * m.nb + b];
  const [values, update] = useState({
    start: "-0.1",
    end: "0.1",
    intervals: "20",
    phase: "0",
  });
  const [fail, error] = useState(""),
    [busy, setBusy] = useState(false),
    [imported, setImported] = useState(null);
  const [calculating, lock] = useState(false);
  const [model, setModel] = useState(s.model || "chgnet");
  const job = useRef(null),
    file = useRef(null);
  const low = useMemo(() => lowestImaginary(m), [m]);
  const gamma = useMemo(
    () => m.q.findIndex((q) => q.every((v) => Math.abs(v) < 1e-8)),
    [m],
  );
  const fields = Object.fromEntries(
    Object.entries(values).map(([k, v]) => [k, v === "" ? NaN : Number(v)]),
  );
  const { start, end, phase, intervals } = fields;
  const key = [i, b, start, end, phase, intervals].join(",");
  useEffect(() => () => job.current?.terminate(), []);
  const u = vector?.i === i && vector?.b === b ? vector.vector : null;
  const metadata = useMemo(() => {
    try {
      const scan = checkScan(m, q, start, end, intervals, phase);
      if (u && scan.atoms <= 2000) buildMode(m, q, u, phase);
      return scan;
    } catch (err) {
      return { problem: err.message };
    }
  }, [m, q, u, start, end, intervals, phase]);
  const { grid, atoms, repeats, problem } = metadata;
  const sample = useMemo(
    () => matchingExample(m, s, i, b, u, phase, grid),
    [m, s, i, b, u, phase, grid],
  );
  const csv = imported?.key === key ? imported : null;
  const same = Array.from(m.freq.subarray(i * m.nb, (i + 1) * m.nb)).filter(
    (t) => Math.abs(t - f) < 1e-4,
  ).length;
  function cancel() {
    job.current?.terminate();
    job.current = null;
    setBusy(false);
  }
  function pick(v) {
    error("");
    setImported(null);
    select(v);
  }
  function download() {
    error("");
    try {
      const worker = new Worker(
        new URL("./frozen.worker.js", import.meta.url),
        { type: "module" },
      );
      job.current = worker;
      setBusy(true);
      worker.onmessage = ({ data }) => {
        if (worker !== job.current) return;
        cancel();
        if (data.error) error(data.error);
        else save(data.bytes, "application/zip", "scan.zip");
      };
      worker.onerror = () => {
        cancel();
        error(
          "The scan worker stopped. Try fewer intervals or a smaller supercell.",
        );
      };
      worker.postMessage({
        m: {
          lattice: m.lattice,
          types: m.types,
          pos: m.pos,
          vectors: m.vectors,
          pathOnly: m.pathOnly,
        },
        q,
        selection,
        vector: u,
        frequency: f,
        ...fields,
        citation: credit(s, m),
      });
    } catch (e) {
      cancel();
      error(e.message);
    }
  }
  async function readCSV(event) {
    const item = event.target.files[0];
    event.target.value = "";
    if (!item) return;
    try {
      if (item.size > 1_000_000)
        throw Error("Choose a scan CSV smaller than 1 MB.");
      setImported({ key, rows: readEnergies(await item.text(), grid) });
      error("");
    } catch (err) {
      error(err.message);
    }
  }
  const isExample =
    s.source === "ML" &&
    s.formula === "BaTiO3" &&
    s.strain === 0 &&
    !!examples[s.model];
  return (
    <div className="frozen">
      <div className="fzHeader">
        <strong>{subscript(s.formula || m.formula)}</strong>
        <span>q = ({q.map(pretty).join(", ")})</span>
        <span className={f < imaginaryThreshold ? "fzImag" : "fzStable"}>
          {pretty(f * units[unit])} {unit}
          {f < imaginaryThreshold ? " · Imaginary" : ""}
        </span>
      </div>
      <fieldset disabled={busy || calculating}>
        <div className="fzPick">
          <Index
            name="q index"
            value={i + 1}
            limit={m.q.length}
            change={(v) => pick({ i: v - 1, b })}
          />
          <Index
            name="Mode"
            value={b + 1}
            limit={m.nb}
            change={(v) => pick({ i, b: v - 1 })}
          />
          {gamma >= 0 && (
            <button
              className="btn outline"
              onClick={() => pick({ i: gamma, b })}
            >
              Go to Γ
            </button>
          )}
          {low && (
            <button
              className="btn outline"
              title="Lowest commensurate mode below −0.1 cm⁻¹ within the supercell limit"
              onClick={() => pick(low)}
            >
              <ArrowDown />
              Lowest imaginary
            </button>
          )}
        </div>
        <div className="fzInputs">
          {Object.entries({
            start: "Start (Å)",
            end: "End (Å)",
            intervals: "Intervals",
            phase: "Phase (°)",
          }).map(([k, label]) => (
            <label key={k}>
              {label}
              <input
                type="number"
                value={values[k]}
                step={k === "intervals" ? 1 : k === "phase" ? 15 : 0.01}
                min={k === "intervals" ? 1 : k === "phase" ? -360 : -5}
                max={k === "intervals" ? 100 : k === "phase" ? 360 : 5}
                onChange={(e) => {
                  update({ ...values, [k]: e.target.value });
                  error("");
                  setImported(null);
                }}
              />
            </label>
          ))}
        </div>
        <p>
          Amplitude is the signed maximum atomic displacement along the real
          mode. The cell and all other modes stay fixed.
        </p>
        {m.explicitVectors && (
          <p className="fzWarning">
            Explicit JSON vectors are treated as Cartesian displacements with
            the basis phase included. Check mass normalization and phase
            conventions before using this scan.
          </p>
        )}
        {same > 1 && (
          <p className="fzWarning">
            {same} modes coincide within 0.0001 THz. This scan uses one
            eigenvector. Other directions can give different energies.
          </p>
        )}
        {Math.abs(f) < 0.01 && (
          <p className="fzWarning">
            Near zero frequency. Check numerical noise and acoustic translations
            before interpreting a soft mode.
          </p>
        )}
      </fieldset>
      {problem ? (
        <p className="fzWarning" role="alert">
          {problem}{" "}
          {problem.includes("vanishes") && (
            <button
              className="inline"
              onClick={() => {
                update({
                  ...values,
                  phase: String(phase > 270 ? phase - 90 : phase + 90),
                });
                error("");
                setImported(null);
              }}
            >
              Shift phase by 90°
            </button>
          )}
        </p>
      ) : (
        <div className="fzSummary">
          <div>
            <b>
              {repeats.join(" × ")} supercell · {atoms.toLocaleString("en-US")}{" "}
              atoms
            </b>
            <div>
              {grid.length} structures · POSCAR, CIF, displacements and CSV
            </div>
          </div>
          {busy ? (
            <button className="btn outline" onClick={cancel}>
              Cancel
            </button>
          ) : (
            <button className="btn primary" onClick={download} disabled={!u}>
              <FileDown />
              {u ? "Download ZIP" : "Reading mode…"}
            </button>
          )}
        </div>
      )}
      {fail && (
        <p role="alert" className="fzWarning">
          {fail}
        </p>
      )}
      <div className="fzHeading">
        <h3>Energy scan</h3>
        <button
          className="btn outline"
          disabled={!!problem || busy || calculating}
          onClick={() => file.current.click()}
        >
          <Upload />
          Load energy CSV
        </button>
        <input
          ref={file}
          hidden
          type="file"
          accept=".csv,text/csv"
          onChange={readCSV}
        />
      </div>
      {!problem && (
        <LiveEnergy
          key={key}
          {...{ m, q, u, fields, atoms, lock }}
          disabled={busy}
          done={(rows) => {
            error("");
            setImported({ key, rows, live: true });
          }}
        />
      )}
      {csv || sample ? (
        <>
          <Curve
            key={key + (csv?.live ? ".live" : csv ? ".file" : ".sample")}
            rows={csv?.rows || sample}
            tag={[
              (m.formula || "crystal").replace(/[^a-zA-Z0-9-]/g, ""),
              "q" + (i + 1),
              "b" + (b + 1),
              "phase" + phase,
              csv?.live ? "nep89" : csv ? "imported" : s.model,
              "energy",
            ].join("-")}
            description={`${m.formula} · q = (${q.join(", ")}) · branch ${b + 1} · phase ${phase}° · ${repeats.join(" × ")} · ${credit(s, m)}`}
            title={
              csv
                ? csv.live
                  ? "NEP89 · Calculated in browser"
                  : "Imported energies"
                : models[s.model].name + " · Precomputed, 0% strain"
            }
            onClear={csv ? () => setImported(null) : null}
          />
          {csv?.live && (
            <p>
              NEP89 (20250409) evaluated this displacement path at fixed cell.
              The energy model can differ from the source of the mode. Check
              promising minima with DFT.
            </p>
          )}
          {!csv && (
            <p>
              Fixed-cell single points for this model’s Γ mode in cubic BaTiO₃.
              These points were precomputed. Run NEP89 to evaluate the current
              path again in your browser.
            </p>
          )}
        </>
      ) : (
        <>
          <p>
            Run a single-point calculation for each structure. Fill{" "}
            <code>energy_eV</code> in <code>scan.csv</code> with total energies
            per supercell. Load the CSV to plot the curve.
          </p>
          {isExample ? (
            <button
              className="inline"
              disabled={busy || calculating}
              onClick={() => {
                update({
                  start: "-0.1",
                  end: "0.1",
                  intervals: "20",
                  phase: "0",
                });
                pick({ i: 0, b: 0 });
              }}
            >
              Show precomputed Γ scan
            </button>
          ) : (
            <p>
              For a worked example, open ML prediction → BaTiO₃ at 0% strain,
              then choose Lowest imaginary.
            </p>
          )}
        </>
      )}
      <details>
        <summary>Run a local machine learning potential</summary>
        <p>
          Keep <code>scan.zip</code> in the repository root. Use the same Python
          environment as{" "}
          <a
            href={repo + "#predict-from-a-structure"}
            target="_blank"
            rel="noreferrer"
          >
            predict.py <ExternalLink size={12} />
          </a>
          . Only use trusted weights.
        </p>
        <label>
          Potential{" "}
          <select value={model} onChange={(e) => setModel(e.target.value)}>
            {Object.entries(models).map(([k, o]) => (
              <option key={k} value={k}>
                {o.name}
              </option>
            ))}
          </select>
        </label>
        <pre>
          python scripts/frozen_scan.py scan.zip --model {model}
          {models[model].weights
            ? " --weights " + models[model].weights
            : ""}{" "}
          --output energies.csv
        </pre>
        <p>
          Load <code>energies.csv</code> above. Check convergence and validate
          candidate wells with DFT. An imaginary frequency alone does not
          establish a double well.
        </p>
      </details>
    </div>
  );
}
export default function Frozen(props) {
  const { m } = props;
  if (!m?.vectors || m.pathOnly || !m.types.length)
    return (
      <div className="frozen">
        <p>
          This record lacks the displacement eigenvectors needed to freeze a
          mode. Frequencies alone cannot determine the displaced coordinates.
        </p>
        <p>
          Use a Phonopy <code>band.yaml</code> with{" "}
          <code>EIGENVECTORS = .TRUE.</code>, a full-mode calculation, or a
          crystal in ML prediction.
        </p>
      </div>
    );
  return <Scan {...props} />;
}
