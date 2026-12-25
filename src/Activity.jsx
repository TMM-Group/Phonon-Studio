import React, { useState, useEffect, useMemo, useRef } from "react";
import { Download, Upload } from "lucide-react";
import { classifyMode } from "./activity.js";
import { subscript } from "./catalog.js";
import { symbol } from "./symmetry.js";
import { units } from "./data.js";
import "./activity.css";

const titles = {
  ir: "IR",
  raman: "Raman",
  hyper: "Hyper-Raman",
  silent: "Silent",
  mechanical: "Mechanical",
  acoustic: "Acoustic",
  optical: "Optical",
};
const channels = ["ir", "raman", "hyper"];
const totals = ["mechanical", "acoustic", "optical"];
function formula(rows, key) {
  return (
    rows
      .filter((r) => r[key])
      .map((r) => (r[key] > 1 ? r[key] : "") + subscript(r.label))
      .join(" + ") || "None"
  );
}
function saveCSV(result) {
  const { rows, orbits } = result;
  const meta = ["Space group", "Point group", "Symmetry tolerance (Å)"];
  const info = [
    result.number,
    result.name,
    result.precision ?? "Wyckoff input",
  ];
  const columns = [...totals, ...channels, "silent"];
  const lines = [
    [
      ...meta,
      "Irrep",
      "Dimension",
      ...columns.map((key) => titles[key] + " multiplicity"),
      ...channels.map((key) => titles[key] + " components"),
      ...orbits.map((o, i) => "Site " + (i + 1) + " " + o.atom + " " + o.wp),
    ],
    ...rows
      .filter((r) => r.mechanical)
      .map((r) => [
        ...info,
        r.label,
        r.dim,
        ...columns.map((k) => r[k]),
        ...channels.map((k) => r.components[k].join(" ")),
        ...orbits.map((o) => o.counts[rows.indexOf(r)]),
      ]),
  ];
  const body = lines
    .map((line) =>
      line
        .map((cell) => '"' + String(cell).replaceAll('"', '""') + '"')
        .join(","),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\uFEFF" + body], { type: "text/csv;charset=utf-8" }),
  );
  a.download = "gamma-activity-sg" + result.number + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}

function AnalysisRows({ rows, keys }) {
  return (
    <div className="act-lines">
      {keys.map((k) => {
        const count = rows.reduce((v, r) => v + r[k] * r.dim, 0);
        return (
          <div className="act-line" key={k}>
            <span>{titles[k]}</span>
            <b>{formula(rows, k)}</b>
            <span aria-label={count + " degrees of freedom"}>{count}</span>
          </div>
        );
      })}
    </div>
  );
}

function GammaSelector({ m, result, selection, select, vector, unit }) {
  const points = useMemo(
    () =>
      m.pathOnly
        ? []
        : m.q.flatMap((q, i) => (Math.hypot(...q) < 1e-7 ? [i] : [])),
    [m],
  );
  const { i, b } = selection;
  const active = points.includes(i);
  const selected = useMemo(
    () =>
      active && vector ? classifyMode(result, vector.vector ?? vector) : null,
    [result, active, vector],
  );
  const frequency = m.freq[i * m.nb + b];
  const value = (index) =>
    (m.freq[index] * (units[unit] || 1)).toFixed(3) + " " + unit;
  let info;
  if (!m.vectors || !points.length)
    info =
      "Branch assignment requires a Γ point with eigenvectors. The selection rules below use the crystal structure.";
  else if (!result.operators)
    info =
      "Only the symmetry decomposition is available. A branch assignment requires a primitive input cell, a unique site map and up to 256 atoms.";
  else if (!active)
    info = (
      <>
        <span>Select a Γ point for branch-specific activity.</span>
        <button
          className="btn outline"
          onClick={() =>
            select({
              i: points.reduce((a, c) =>
                Math.abs(c - i) < Math.abs(a - i) ? c : a,
              ),
              b,
            })
          }
        >
          Go to Γ
        </button>
      </>
    );
  else {
    let verdict = vector
      ? "No valid displacement for this mode."
      : "Reading displacement…";
    if (selected?.translation)
      verdict = "Translation-like · excluded from optical activity";
    else if (selected?.mixed || (selected && Math.abs(frequency) < 0.001))
      verdict = "Mixed or near-zero mode · no unique assignment";
    else if (selected)
      verdict = (
        <>
          <strong>{subscript(selected.label)}</strong> ·{" "}
          {selected.active.map((k) => titles[k]).join(", ") || "Silent"} ·{" "}
          {(100 * selected.weight).toFixed(1)}% projection
          {frequency < 0 ? " · unstable" : ""}
        </>
      );
    info = (
      <>
        <div className="act-choices">
          {points.length > 1 ? (
            <select
              aria-label="Γ path sample"
              value={i}
              onChange={(e) => select({ i: +e.target.value, b })}
            >
              {points.map((j) => (
                <option key={j} value={j}>
                  Γ · q {j + 1}
                </option>
              ))}
            </select>
          ) : (
            <span>Γ</span>
          )}
          <select
            aria-label="Γ branch"
            value={b}
            onChange={(e) => select({ i, b: +e.target.value })}
          >
            {Array.from({ length: m.nb }, (_, j) => (
              <option key={j} value={j}>
                Mode {j + 1} · {value(i * m.nb + j)}
              </option>
            ))}
          </select>
        </div>
        <span aria-live="polite">{verdict}</span>
      </>
    );
  }
  return <div className="act-mode">{info}</div>;
}

function Details({ result }) {
  const { rows, orbits } = result;
  const indices = rows.flatMap((r, i) => (r.mechanical ? [i] : []));
  return (
    <>
      <details>
        <summary>Mechanical, acoustic and optical representations</summary>
        <AnalysisRows rows={rows} keys={totals} />
      </details>
      <details>
        <summary>Wyckoff contributions · {orbits.length} sites</summary>
        <p>
          Each site contributes to the mechanical representation. The three
          translations are subtracted once for the whole crystal.
        </p>
        <div className="act-scroll">
          <table>
            <thead>
              <tr>
                <th>Site</th>
                <th>Symmetry</th>
                {indices.map((i) => (
                  <th key={i}>{subscript(rows[i].label)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {orbits.map((site, i) => (
                <tr key={i}>
                  <th>
                    {site.atom} · {site.wp}
                  </th>
                  <td>{site.symmetry}</td>
                  {indices.map((j) => (
                    <td key={j}>{site.counts[j] || "·"}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <details>
        <summary>Allowed tensor components</summary>
        <p>
          Cartesian axes in the standard setting with x along a for hexagonal
          axes. For D₆, D₆h and C₆v, the in-plane C₂′ axes or vertical mirror
          planes are 30° from a. Choosing the other set interchanges B₁ and B₂.
          In x(yz), x labels the outgoing field and yz the symmetric incident
          pair. Entries indicate possible components, without relative signs or
          amplitudes.
        </p>
        <div className="act-scroll">
          <table className="act-tensors">
            <thead>
              <tr>
                <th>Optical irrep</th>
                {channels.map((k) => (
                  <th key={k}>{titles[k]}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows
                .filter((r) => r.optical)
                .map((r) => (
                  <tr key={r.label}>
                    <th>{subscript(r.label)}</th>
                    {channels.map((key) => (
                      <td key={key}>{r.components[key].join(", ") || "—"}</td>
                    ))}
                  </tr>
                ))}
            </tbody>
          </table>
          {!rows.some((r) => r.optical) && <p>No optical modes.</p>}
        </div>
      </details>
      <details>
        <summary>How to read the results</summary>
        <p>
          For ordered, nonmagnetic crystals at Γ, the displacement
          representation is induced from the occupied sites. Uniform
          translations transform as the polar vector V. Electric-dipole IR,
          ordinary Raman and degenerate hyper-Raman transform as V, Sym²(V) and
          V ⊗ Sym²(V), respectively. A mode can belong to multiple channels.
          Silent means forbidden in all three.
        </p>
        <p>
          A and B count singlets, E counts doublets and T counts triplets.
          Complex-conjugate partners are paired. The last column counts
          displacement degrees of freedom. Activity describes symmetry
          permission. Intensities, experimental geometries and effective charges
          require separate calculations.
        </p>
        <p>
          Branch labels use point-group projectors on the complex Γ displacement
          after subtracting the mean translation. A label requires at least 99%
          in one optical irrep. Near-uniform displacements are marked
          translation-like. Directional LO–TO corrections and mixed modes can
          complicate assignments.{" "}
          <a
            href="https://cryst.ehu.eus/rep/sam.html"
            target="_blank"
            rel="noreferrer"
          >
            Compare with Bilbao SAM
          </a>
          .
        </p>
      </details>
    </>
  );
}
export default function Activity({ m, s, selection, vector, select, unit }) {
  const [mode, setMode] = useState(m?.types?.length ? "current" : "example");
  const [symprec, setSymprec] = useState(0.001);
  const [number, setNumber] = useState("167");
  const [sites, setSites] = useState("Al 12c\nO 18e");
  const [file, setFile] = useState(null);
  const input = useRef(null);
  const request = useMemo(() => {
    if (mode === "current") {
      if (!m?.types?.length) return null;
      const { types, pos, lattice } = m;
      return {
        mode,
        cell: { types, pos, lattice },
        symprec,
        withOperators: m.vectors,
      };
    }
    if (mode === "sites") return { mode, number: Number(number), sites };
    if (mode === "import") return file ? { mode, file, symprec } : null;
    return { mode, symprec };
  }, [mode, mode === "current" ? m : null, number, sites, file, symprec]);
  const [response, setResponse] = useState(null);
  useEffect(() => {
    if (!request) return;
    let worker, timeout;
    const finish = (body) => {
      clearTimeout(timeout);
      worker?.terminate();
      setResponse({ request, ...body });
    };
    if (request.mode === "import" && request.file.size >= 4e6) {
      finish({ error: "Choose a structural file smaller than 4 MB." });
      return;
    }
    const schedule = setTimeout(
      () => {
        try {
          worker = new Worker(
            new URL("./activity.worker.js", import.meta.url),
            { type: "module" },
          );
          timeout = setTimeout(
            () =>
              finish({
                error:
                  "Symmetry analysis timed out. Try a smaller cell or adjust the tolerance.",
              }),
            15000,
          );
          worker.onerror = () =>
            finish({
              error:
                "Unable to start the local symmetry engine. Please reopen this dialog.",
            });
          worker.onmessage = (e) => finish(e.data);
          worker.postMessage(request);
        } catch {
          finish({ error: "Unable to start the symmetry engine." });
        }
      },
      mode === "sites" ? 275 : 0,
    );
    return () => {
      clearTimeout(schedule);
      clearTimeout(timeout);
      worker?.terminate();
    };
  }, [request]);
  const { result, error } =
    request && response?.request === request ? response : {};
  const filename =
    mode === "current"
      ? subscript(s?.formula || m?.formula || "Crystal")
      : mode === "example"
        ? "Al₂O₃"
        : mode === "import"
          ? file?.name
          : "Wyckoff sites";
  return (
    <div className="act">
      <div className="act-tabs" role="group" aria-label="Crystal source">
        {Object.entries({
          current: "Current crystal",
          example: "Al₂O₃ example",
          sites: "Wyckoff input",
          import: "CIF or POSCAR",
        }).map(([key, label]) => (
          <button
            key={key}
            disabled={key === "current" && !m?.types?.length}
            aria-pressed={mode === key}
            onClick={() => setMode(key)}
          >
            {label}
          </button>
        ))}
      </div>
      {mode === "sites" && (
        <div className="act-form">
          <label>
            Space group
            <input
              type="number"
              min="1"
              max="230"
              value={number}
              onChange={(e) => setNumber(e.target.value)}
            />
          </label>
          <label>
            Occupied sites
            <textarea
              value={sites}
              rows={2}
              maxLength={4096}
              onChange={(e) => setSites(e.target.value)}
              spellCheck={false}
            />
          </label>
          <p>
            Use the standard setting. Enter one orbit per line, e.g. Al 12c.
            Wyckoff input assumes a fully occupied structure with the specified
            space group.
          </p>
        </div>
      )}
      {mode === "import" && (
        <div className="act-import">
          <button className="btn outline" onClick={() => input.current.click()}>
            <Upload />
            Choose structure
          </button>
          <input
            type="file"
            hidden
            ref={input}
            aria-label="Upload crystal structure"
            onChange={(e) => {
              setFile(e.target.files[0] || null);
              e.target.value = "";
            }}
          />
          <p>
            Ordered CIF or VASP 5 POSCAR, up to 2,048 sites. Use explicit CIF
            symmetry operations for nonstandard settings. Files stay on this
            device.
          </p>
        </div>
      )}
      {mode === "example" && (
        <p>
          Corundum · a = 4.7597 Å · c = 12.9935 Å · Al 12c (0, 0, 0.3523) · O
          18e (0.3065, 0, ¼)
        </p>
      )}
      {mode !== "sites" && request && (
        <div className="act-meta">
          <div>
            <b>{filename}</b>
            {result && (
              <>
                {" "}
                · {symbol(result.number)} ({result.number}) ·{" "}
                {subscript(result.name)} ({result.pg})
              </>
            )}
          </div>
          <label>
            Tolerance{" "}
            <select
              aria-label="Activity symmetry tolerance"
              value={symprec}
              onChange={(e) => setSymprec(+e.target.value)}
            >
              {[0.00001, 0.0001, 0.001, 0.01, 0.1].map((v) => (
                <option key={v} value={v}>
                  {v} Å
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {request && !error && !result && (
        <p role="status">Analyzing the Γ representation…</p>
      )}
      {result && (
        <>
          {mode === "sites" && (
            <div className="act-meta">
              <b>
                {symbol(result.number)} ({result.number}) ·{" "}
                {subscript(result.name)} ({result.pg})
              </b>
            </div>
          )}
          {mode === "current" && (
            <GammaSelector
              {...{ m, result, selection, select, unit, vector }}
            />
          )}
          <div className="act-summary">
            <span>
              Γ optical activity · {result.n}{" "}
              {result.n === 1 ? "atom" : "atoms"} per primitive cell ·{" "}
              {3 * result.n - 3} optical degrees of freedom
            </span>
            <button className="inline" onClick={() => saveCSV(result)}>
              <Download /> Export CSV
            </button>
          </div>
          <AnalysisRows rows={result.rows} keys={[...channels, "silent"]} />
          <p>
            Symmetry-allowed modes only. Acoustic translations are excluded.
            Channels may overlap and do not predict peak intensities.
          </p>
          <Details result={result} />
        </>
      )}
    </div>
  );
}
