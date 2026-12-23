import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  BookOpen,
  Box,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Cpu,
  Database,
  Download,
  ExternalLink,
  FileUp,
  Info,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  Search,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Upload,
  X,
} from "lucide-react";
import "@fontsource-variable/inter/index.css";
import "./style.css";
import { Chart } from "./Chart.jsx";
import Crystal from "./Crystal.jsx";
import { units, decode } from "./data.js";
import { countAtoms } from "./crystal.js";
import {
  sources,
  record,
  featured,
  repo,
  credit,
  by,
  px,
  pxUrl,
  originalRecord,
} from "./catalog.js";
import Export from "./Export.jsx";

function Icon({ label, children, ...rest }) {
  return (
    <button
      type="button"
      className="icon"
      title={label}
      aria-label={label}
      {...rest}
    >
      {children}
    </button>
  );
}
function Range({ label, value, min, max, step, set }) {
  return (
    <input
      aria-label={label}
      type="range"
      value={value}
      min={min}
      max={max}
      step={step}
      onChange={(e) => set(+e.target.value)}
      style={{ "--pct": (100 * (value - min)) / (max - min) + "%" }}
    />
  );
}
function Toggle({ label, on, set, disabled }) {
  return (
    <button
      className="toggle"
      disabled={disabled}
      role="switch"
      aria-checked={on}
      onClick={() => set(!on)}
    >
      {label}
      <i />
    </button>
  );
}
function Select({ value, set, options, label, disabled }) {
  return (
    <label className="select">
      <select
        aria-label={label}
        disabled={disabled}
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        {options.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
      <ChevronDown size={16} />
    </label>
  );
}
function Modal({ title, close, children, wide }) {
  const ref = useRef();
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={wide ? "wide" : ""}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="sheet">
        <div className="modal-title">
          <h2>{title}</h2>
          <Icon label="Close" onClick={close}>
            <X />
          </Icon>
        </div>
        {children}
      </div>
    </dialog>
  );
}
function Header({ open }) {
  return (
    <header>
      <div className="navwrap">
        <button className="brand" onClick={() => open("")}>
          <svg width="45" height="33" viewBox="0 0 50 32" aria-hidden="true">
            <path
              d="M3 11C4 30 9 30 11 6 C13 33 20 33 25 12 C28 32 36 32 39 6 Q44 45 47 11"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
            />
            {[
              [3, 11],
              [11, 6],
              [25, 12],
              [39, 6],
              [47, 11],
            ].map(([x, y]) => (
              <circle key={x} cx={x} cy={y} r={2.8} fill="currentColor" />
            ))}
          </svg>
          Phonon Studio
        </button>
        <nav>
          <button className="active" onClick={() => open("")}>
            <Activity />
            Visualizer
          </button>
          <button onClick={() => open("Data library")}>
            <Database />
            Data library
          </button>
          <button onClick={() => open("ML prediction")}>
            <Cpu />
            ML prediction
          </button>
        </nav>
        <div className="links">
          <button onClick={() => open("Documentation")} aria-label="Docs">
            <BookOpen />
            <span>Docs</span>
          </button>
          <em />
          <a
            href={repo}
            target="_blank"
            rel="noreferrer"
            title="GitHub repository"
            aria-label="GitHub repository"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 .4a11.9 11.9 0 0 0-3.76 23.2c.6.11.82-.26.82-.57v-2.22c-3.34.73-4.04-1.41-4.04-1.41-.54-1.39-1.34-1.76-1.34-1.76-1.1-.75.08-.73.08-.73 1.21.08 1.85 1.23 1.85 1.23 1.07 1.84 2.82 1.31 3.51 1 .11-.78.42-1.31.76-1.61-2.66-.3-5.46-1.33-5.46-5.89 0-1.31.47-2.38 1.23-3.22-.12-.3-.53-1.53.12-3.18 0 0 1-.32 3.29 1.23a11.5 11.5 0 0 1 6 0c2.28-1.55 3.29-1.23 3.29-1.23.65 1.65.24 2.88.12 3.18a4.65 4.65 0 0 1 1.23 3.22c0 4.57-2.81 5.58-5.48 5.88.43.37.82 1.11.82 2.24v3.27c0 .32.22.69.83.57A11.9 11.9 0 0 0 12 .4Z" />
            </svg>
          </a>
        </div>
      </div>
    </header>
  );
}
const pxWarning =
  "Phonix flags incorrect paths and labels in space groups 5, 8, 9, 12, 15 and 38–41. Verify the space group before using a figure.";
function Library({ load, open }) {
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState("All sources"),
    [items, setItems] = useState([]),
    [page, setPage] = useState(0),
    [error, setError] = useState("");
  useEffect(() => {
    const read = async (file) =>
      JSON.parse(
        decode(
          new Uint8Array(
            await (await fetch("data/" + file + ".json.gz")).arrayBuffer(),
          ),
        ),
      );
    Promise.all([read("index"), read("phonix")])
      .then(([rows, ph]) => {
        const names = new Map(rows.map(([id, s]) => [id, s]));
        for (const f of featured) names.set(f[0], f[1]);
        const seen = new Set(featured.map(([id, , s]) => s + id));
        setItems(
          [
            ...featured,
            ...rows,
            ...ph.map(([id, k]) => [
              id,
              names.get(id.split("-")[0]) || "",
              "PX",
              k,
            ]),
          ].filter(([id, , s], i) => i < featured.length || !seen.has(s + id)),
        );
      })
      .catch(() => setError("Index unavailable. Reopen the library to retry."));
  }, []);
  const result = useMemo(
    () =>
      items.filter(
        ([id, f, s, t]) =>
          (!/^mp-\d+$/i.test(query.trim()) ||
            "mp-" + id.split("-")[0] === query.trim().toLowerCase()) &&
          (filter === "All sources" || sources[s] === filter) &&
          query
            .toLowerCase()
            .trim()
            .split(/\s+/)
            .every((k) =>
              (f + " mp-" + id + " " + (t || "")).toLowerCase().includes(k),
            ),
      ),
    [items, query, filter],
  );
  return (
    <>
      <div className="filters">
        <label className="search">
          <Search />
          <input
            autoFocus
            placeholder="Formula, element or mp-ID"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
          />
        </label>
        <Select
          value={filter}
          set={(v) => {
            setFilter(v);
            setPage(0);
          }}
          label="Database"
          options={["All sources", "Phonix", "Materials Project", "PhononDB"]}
        />
      </div>
      <div className="pager">
        <span>
          {error ||
            (!items.length
              ? "Loading catalog…"
              : result.length.toLocaleString("en-US") + " records")}
        </span>
        <span>
          {result.length ? page * 8 + 1 : 0}–
          {Math.min(page * 8 + 8, result.length)}
        </span>
        <Icon label="First page" disabled={!page} onClick={() => setPage(0)}>
          <ChevronsLeft />
        </Icon>
        <Icon
          label="Previous page"
          disabled={!page}
          onClick={() => setPage(page - 1)}
        >
          <ChevronLeft />
        </Icon>
        <Icon
          label="Next page"
          disabled={(page + 1) * 8 >= result.length}
          onClick={() => setPage(page + 1)}
        >
          <ChevronRight />
        </Icon>
        <Icon
          label="Last page"
          disabled={(page + 1) * 8 >= result.length}
          onClick={() => setPage(Math.floor((result.length - 1) / 8))}
        >
          <ChevronsRight />
        </Icon>
      </div>
      <div className="records">
        {result.slice(page * 8, page * 8 + 8).map((r) => {
          const [id, f, s, t, file] = r,
            link = s === "PX" && !file;
          const Item = link ? "a" : "button";
          return (
            <Item
              key={s + id}
              className="record"
              {...(link
                ? { href: pxUrl(id), target: "_blank", rel: "noreferrer" }
                : { onClick: () => load(record(r)) })}
            >
              <b>{f || "mp-" + id.split("-")[0]}</b>
              <code>mp-{id.split("-")[0]}</code>
              <span>
                {sources[s]}
                {s === "PX" && (
                  <small>
                    {id.includes("volrelax")
                      ? "Volume relaxed"
                      : "Fixed volume"}
                    {t === "kappa" || file ? " · κL" : ""}
                  </small>
                )}
              </span>
              <span>
                {link ? "Source" : file ? "View" : "Load"}
                {link ? <ExternalLink /> : <ChevronRight />}
              </span>
            </Item>
          );
        })}
      </div>
      <p>
        Phonix v2026.03.28.1 lists 28,094 calculations by MP ID. Formula search
        covers matched IDs. Open a source page to download its archive, then{" "}
        <button className="inline" onClick={() => open("Import data")}>
          import it here
        </button>
        . {pxWarning}
      </p>
      <button className="inline" onClick={() => open("Documentation")}>
        Sources, licenses and attribution
      </button>
    </>
  );
}
function Import({ choose }) {
  return (
    <>
      <label
        className="drop"
        onDrop={(e) => {
          e.preventDefault();
          choose(e.dataTransfer.files[0]);
        }}
        onDragOver={(e) => e.preventDefault()}
      >
        <FileUp size={34} />
        <b>Drop a file or browse</b>
        <small>Processed locally on your device</small>
        <input
          type="file"
          aria-label="Select a phonon file"
          onChange={(e) => choose(e.target.files[0])}
        />
      </label>
      <h3>Phonopy · band.yaml</h3>
      <p>
        VASP, Quantum ESPRESSO, ABINIT, CP2K, ABACUS and SIESTA can supply
        forces through Phonopy. Use a band file with the cell, atoms and masses.
        For animations, include
      </p>
      <pre>EIGENVECTORS = .TRUE.{"\n"}BAND = AUTO</pre>
      <h3>Phonix · .tar.gz or harmonic/*.json</h3>
      <p>
        Use an individual material archive. The first harmonic JSON is selected.
        For a particular supercell, select its JSON directly. {pxWarning}
      </p>
      <h3>Other formats</h3>
      <p>
        Phononwebsite JSON, Materials Project DFPT JSON, gzipped JSON or YAML,
        QE matdyn .freq.gp (cm⁻¹) and CSV (distance, then THz branches). Tables
        show bands only.
      </p>
    </>
  );
}
function Predict({ load, open }) {
  const [model, setModel] = useState("BaTiO3"),
    [s, setS] = useState(0);
  return (
    <>
      <p>
        Estimate harmonic modes at a fixed isotropic strain. Select a trained
        crystal and strain. No coordinates leave your browser.
      </p>
      <div className="field">
        Crystal
        <Select
          label="Crystal"
          value={model}
          set={setModel}
          options={["BaTiO3", "GaAs", "Si"]}
        />
      </div>
      <div className="field">
        Isotropic strain{" "}
        <b>
          {s > 0 ? "+" : ""}
          {s.toFixed(1)}%
        </b>
      </div>
      <Range label="Strain" value={s} min={-3} max={3} step={0.1} set={setS} />
      <div className="between">
        <small>−3%</small>
        <small>+3%</small>
      </div>
      <p>
        Experimental cubic regression of force constants from seven CHGNet
        calculations, 3 × 3 × 3 supercells, fixed fractional coordinates and no
        LO–TO correction. Six held-out strains give mean absolute frequency
        errors of {{ Si: "1.20", GaAs: "0.36", BaTiO3: "0.26" }[model]} THz
        against CHGNet. Use for exploration only.
      </p>
      <button
        className="primary btn full"
        onClick={() =>
          load({
            formula: model,
            source: "ML",
            strain: s,
            url: "data/" + model + "-model.json.gz",
            title:
              (model === "Si"
                ? "Diamond"
                : model === "GaAs"
                  ? "Zinc blende"
                  : "Cubic") +
              " · " +
              s.toFixed(1) +
              "% strain",
          })
        }
      >
        <Cpu />
        Predict and visualize
      </button>
      <h3>Use your own CIF or POSCAR</h3>
      <p>
        Run the{" "}
        <a
          href={repo + "#predict-from-a-structure"}
          target="_blank"
          rel="noreferrer"
        >
          local CHGNet workflow
        </a>{" "}
        on a relaxed structure, then{" "}
        <button className="inline" onClick={() => open("Import data")}>
          import band.yaml
        </button>
        .
      </p>
      <pre>python scripts/predict.py POSCAR --repeat 3</pre>
    </>
  );
}
function Docs({ m, s, api }) {
  return (
    <div className="docs">
      <h3>Explore a mode</h3>
      <p>
        Select a point on a branch, or drag along the plot. Use ← and → for q
        points, ↑ and ↓ for modes, and Space to pause. Drag the lattice to
        rotate it, scroll to zoom and double-click to reset. The sliders control
        display amplitude and playback speed. Neither is a physical time or
        displacement scale.
      </p>
      <p>
        Negative frequencies denote imaginary modes. Colors group the first
        three branches and the remaining branches by file index. Crossings,
        instabilities and band ordering can change their physical character.
        Click a legend entry to hide a group. Export always includes all
        branches.
      </p>
      {m && (
        <>
          <h3>Current calculation</h3>
          <p>
            {m.q.length} q points · {m.nb} modes · {m.types.length} atoms in the
            input cell ·{" "}
            {m.vectors ? "Eigenvectors available" : "No eigenvectors"}
            {api.current && m.types.length > 0
              ? " · " + (api.current.gpu ? "WebGL 2" : "Canvas 2D")
              : ""}
          </p>
          <p>{credit(s, m)}</p>
          {originalRecord(s) && (
            <p>
              <a href={originalRecord(s)} target="_blank" rel="noreferrer">
                {s.source === "DB" && !s.mdr && s.id !== "149"
                  ? "Open the NIMS collection"
                  : "View original record"}{" "}
                <ExternalLink size={14} />
              </a>
              {s.source === "DB" &&
                s.id !== "149" &&
                " · Verify the material, phase and Rights field before publishing."}
            </p>
          )}
        </>
      )}
      <h3>Sources and reuse</h3>
      <p>
        <a href={px} target="_blank" rel="noreferrer">
          Phonix v2026.03.28.1
        </a>{" "}
        · M. Ohnishi et al.,{" "}
        <a href="https://doi.org/10.1038/s41524-026-02033-w">
          npj Computational Materials (2026)
        </a>
        . <a href={by}>CC BY 4.0</a>. The manifest was compacted, matched to MP
        IDs and linked to the original material pages. The bundled GaAs spectrum
        is a compressed copy, displayed with converted units. {pxWarning}
      </p>
      <p>
        <a href="https://doi.org/10.48505/nims.4197">PhononDB</a> · A. Togo,
        NIMS. CC BY 4.0 where specified, check each original record. Includes
        the{" "}
        <a href="https://mdr.nims.go.jp/datasets/634c64a4-2849-47ae-9011-f53d1cf6bcac">
          Si dataset
        </a>
        . Force constants converted by Phononwebsite, diagonalized here.
      </p>
      <p>
        <a href="https://doi.org/10.1038/sdata.2018.65">
          Materials Project DFPT
        </a>{" "}
        · G. Petretto et al. (2018), LBNL. Selected data fetched from AWS Open
        Data under{" "}
        <a href="https://materialsproject.org/about/terms">MP terms</a>. Verify
        batch terms, including <a href={by}>CC BY 4.0</a> where applicable.
        Contact MP about acknowledgements before repackaging and publicly
        redistributing its data.
      </p>
      <p>
        Include the creator, source, license and changes in your publication. No
        endorsement is implied.{" "}
        <a href={repo + "/blob/main/DATA.md"}>Data notices</a> ·{" "}
        <a href="https://github.com/henriquemiranda/phononwebsite">
          Phononwebsite
        </a>{" "}
        by H. P. C. Miranda et al. ·{" "}
        <a href="./phononwebsite-LICENSE.txt">BSD-3-Clause</a> ·{" "}
        <a href="./licenses.txt">Package licenses</a>.
      </p>
    </div>
  );
}
const defaults = {
  play: !matchMedia("(prefers-reduced-motion: reduce)").matches,
  amplitude: 0.16,
  speed: 1,
  style: "Ball and stick",
  vectors: false,
  bonds: true,
  cell: false,
  radius: 1,
  cutoff: 1.15,
  reps: [3, 3, 2],
};
function App() {
  const [modal, open] = useState(""),
    [busy, setBusy] = useState("Loading GaAs…"),
    [error, setError] = useState(""),
    [state, setState] = useState({}),
    [wide, expand] = useState(""),
    [unit, setUnit] = useState("THz");
  const [p, change] = useState(defaults),
    [selection, select] = useState({ i: 0, b: 0 }),
    [vector, setVector] = useState(null);
  const api = useRef(null),
    loading = useRef(null),
    active = useRef(null),
    req = useRef(0);
  const { m, s } = state;
  const set = (k, v) => change((prev) => ({ ...prev, [k]: v }));
  const cancel = () => {
    loading.current?.terminate();
    loading.current = null;
    setBusy("");
  };
  const load = useCallback((source) => {
    cancel();
    open("");
    setError("");
    expand("");
    const w = new Worker(new URL("./worker.js", import.meta.url), {
      type: "module",
    });
    loading.current = w;
    const message =
      source.source === "ML"
        ? "Solving phonon modes"
        : "Loading " + (source.formula || source.title);
    setBusy(message + "…");
    const fail = (msg) => {
      setError(msg);
      if (loading.current === w) cancel();
    };
    w.onerror = (e) =>
      fail(e.message || "The data worker stopped. Try a smaller input.");
    w.onmessage = ({ data }) => {
      if (data.error) return fail(data.error);
      if (data.progress !== undefined)
        return setBusy(message + " · " + Math.round(100 * data.progress) + "%");
      if (data.meta) {
        const m = data.meta;
        active.current?.terminate();
        active.current = w;
        loading.current = null;
        setState({ m, s: { ...source, formula: source.formula || m.formula } });
        setVector(null);
        setBusy("");
        change({
          ...defaults,
          reps:
            m.types.length <= 3
              ? [3, 3, 2]
              : m.types.length < 16
                ? [2, 2, 2]
                : [1, 1, 1],
        });
        select({ i: Math.floor(m.q.length * 0.16), b: Math.min(4, m.nb - 1) });
        api.current?.reset();
      } else if (data.key === req.current) setVector(data.vector);
    };
    w.postMessage({
      load: true,
      file: source.file,
      url: source.url ? new URL(source.url, document.baseURI).href : null,
      strain: source.strain,
    });
  }, []);
  useEffect(() => {
    load(record(featured[0]));
    return () => {
      loading.current?.terminate();
      active.current?.terminate();
    };
  }, [load]);
  const { i, b } = selection;
  useEffect(() => {
    if (m?.vectors) active.current.postMessage({ i, b, key: ++req.current });
  }, [m, i, b]);
  const step = (di, db) =>
    select({
      i: (i + di + m.q.length) % m.q.length,
      b: (b + db + m.nb) % m.nb,
    });
  useEffect(() => {
    const handler = (e) => {
      if (
        modal ||
        !m ||
        ["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)
      )
        return;
      if (e.key === "Escape") expand("");
      if (e.key === " " && e.target.tagName !== "BUTTON" && m.vectors) {
        e.preventDefault();
        set("play", !p.play);
      }
      if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        step(
          +(e.key === "ArrowRight") - (e.key === "ArrowLeft"),
          +(e.key === "ArrowUp") - (e.key === "ArrowDown"),
        );
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  });
  const choose = (file) => {
    if (!file) return;
    const match = file.name.match(/^(mp-(\d+(?:-volrelax)?))\.tar\.gz$/i);
    load({
      file,
      source: match ? "PX" : "file",
      id: match?.[2],
      title: file.name,
    });
  };
  const viewing = useMemo(
    () => (modal && modal !== "Export" ? { ...p, play: false } : p),
    [p, modal],
  );
  const modeTitle = "Mode " + (b + 1) + " / " + m?.nb;
  const reps = p.reps.join(" × ");
  const disabled = !m?.types.length;
  const full = (key) => (
    <Icon
      label={wide ? "Exit expanded view" : "Expand " + key}
      onClick={() => expand(wide ? "" : key)}
    >
      {wide ? <Minimize /> : <Maximize />}
    </Icon>
  );
  const display = s?.formula?.replace(/\d+/g, (n) =>
    n.replace(/\d/g, (d) => "₀₁₂₃₄₅₆₇₈₉"[d]),
  );
  return (
    <>
      <Header open={open} />
      <main
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          choose(e.dataTransfer.files[0]);
        }}
      >
        <div className="top">
          <div className="material">
            <button
              onClick={() => open("Data library")}
              aria-label="Change material"
            >
              <span className="box">
                <Box />
              </span>
              <strong>{display || "Phonon Studio"}</strong>
              <ChevronDown />
            </button>
            <em />
            <span className="title">{s?.title}</span>
            {s?.id && (
              <button className="ident" onClick={() => open("Documentation")}>
                mp-{s.id}
              </button>
            )}
            {s?.source === "ML" && (
              <button className="pred" onClick={() => open("ML prediction")}>
                ML estimate
              </button>
            )}
          </div>
          <div className="actions">
            <button className="btn outline" onClick={() => open("Import data")}>
              <Upload />
              Import data
            </button>
            <button
              disabled={!m}
              className="btn primary"
              onClick={() => open("Export")}
            >
              <Download />
              Export
              <ChevronDown size={17} />
            </button>
          </div>
        </div>
        {m && (
          <>
            <div
              className={
                "workspace " +
                (wide ? "wide-" + wide : "") +
                (disabled ? " onlychart" : "")
              }
            >
              {!disabled && (
                <section className="panel structure">
                  <div className="paneltop">
                    <h2>Crystal structure</h2>
                    <Icon
                      label="Reset camera"
                      onClick={() => api.current.reset()}
                    >
                      <RotateCcw />
                    </Icon>
                    <Icon
                      label="Structure settings"
                      onClick={() => open("Structure settings")}
                    >
                      <SlidersHorizontal />
                    </Icon>
                    {full("crystal")}
                  </div>
                  <Crystal
                    m={m}
                    p={viewing}
                    vector={vector}
                    selection={selection}
                    api={api}
                  />
                  <div className="panelbottom player">
                    <button
                      className="play"
                      aria-label={p.play ? "Pause" : "Play"}
                      disabled={!m.vectors}
                      onClick={() => set("play", !p.play)}
                    >
                      {p.play ? (
                        <Pause fill="currentColor" />
                      ) : (
                        <Play fill="currentColor" />
                      )}
                    </button>
                    <Icon label="Previous q point" onClick={() => step(-1, 0)}>
                      <SkipBack fill="currentColor" />
                    </Icon>
                    <Icon label="Next q point" onClick={() => step(1, 0)}>
                      <SkipForward fill="currentColor" />
                    </Icon>
                    <em />
                    <label className="speed">
                      <span>Speed</span>
                      <Range
                        label="Speed"
                        value={p.speed}
                        set={(v) => set("speed", v)}
                        min={0.1}
                        max={2}
                        step={0.1}
                      />
                      <output>{p.speed}×</output>
                    </label>
                    <em />
                    <Box className="repeatIcon" />
                    <Select
                      label="Supercell"
                      value={reps}
                      options={[
                        ...new Set(
                          [
                            reps,
                            "1 × 1 × 1",
                            "2 × 2 × 2",
                            "3 × 3 × 2",
                            "3 × 3 × 3",
                            "4 × 4 × 4",
                            "6 × 6 × 6",
                            "10 × 10 × 10",
                            "20 × 20 × 20",
                            "30 × 30 × 30",
                          ]
                            .filter(
                              (x) =>
                                countAtoms(m, x.split(" × ").map(Number)) <=
                                100000,
                            )
                            .concat("Custom…"),
                        ),
                      ]}
                      set={(v) =>
                        v === "Custom…"
                          ? open("Structure settings")
                          : set("reps", v.split(" × ").map(Number))
                      }
                    />
                  </div>
                </section>
              )}
              <section className="panel dispersion">
                <div className="paneltop">
                  <h2>Phonon dispersion</h2>
                  <Select
                    label="Frequency units"
                    options={Object.keys(units)}
                    value={unit}
                    set={setUnit}
                  />
                  {full("plot")}
                </div>
                <Chart
                  key={s.title}
                  m={m}
                  unit={unit}
                  onPick={select}
                  selection={selection}
                />
                <div className="panelbottom mode">
                  <Icon label="Previous mode" onClick={() => step(0, -1)}>
                    <ChevronLeft />
                  </Icon>
                  <button
                    className="modebtn"
                    onClick={() => open("Select mode")}
                  >
                    {modeTitle}
                  </button>
                  <Icon label="Next mode" onClick={() => step(0, 1)}>
                    <ChevronRight />
                  </Icon>
                  <em />
                  <button
                    className="coords"
                    onClick={() => open("Select mode")}
                  >
                    {m.pathOnly
                      ? "Distance " + m.x[i].toFixed(4)
                      : "q = (" +
                        m.q[i]
                          .map((x) => (Math.abs(x) < 0.0005 ? 0 : x).toFixed(2))
                          .join(", ") +
                        ")"}
                  </button>
                </div>
              </section>
            </div>
            {!disabled && (
              <section className="strip">
                <label className="amp">
                  <Activity />
                  Amplitude
                  <Range
                    label="Amplitude"
                    value={p.amplitude}
                    min={0}
                    max={0.42}
                    step={0.01}
                    set={(v) => set("amplitude", v)}
                  />
                </label>
                <em />
                <Toggle
                  label="Vectors"
                  on={p.vectors}
                  set={(v) => set("vectors", v)}
                  disabled={!m.vectors}
                />
                <Toggle
                  label="Bonds"
                  on={
                    p.bonds &&
                    p.style === "Ball and stick" &&
                    countAtoms(m, p.reps) <= 24000
                  }
                  set={(v) => set("bonds", v)}
                  disabled={
                    p.style !== "Ball and stick" ||
                    countAtoms(m, p.reps) > 24000
                  }
                />
                <Toggle
                  label="Unit cell"
                  on={p.cell}
                  set={(v) => set("cell", v)}
                />
                <em />
                <Select
                  label="Rendering style"
                  options={["Ball and stick", "Space filling", "Points"]}
                  value={p.style}
                  set={(v) => set("style", v)}
                />
              </section>
            )}
            <footer>
              <button onClick={() => open("Documentation")}>
                <Info size={15} />
                {sources[s.source]}
                {s.source === "PX"
                  ? " · Ohnishi et al. (2026) · CC BY 4.0"
                  : ""}{" "}
                · Sources &amp; licenses
              </button>
              <span>
                {m.q.length} q points · {m.nb} branches
                {!disabled
                  ? " · " +
                    countAtoms(m, p.reps).toLocaleString("en-US") +
                    " atoms"
                  : ""}
              </span>
            </footer>
          </>
        )}
      </main>
      {busy && (
        <div className="status" role="status">
          <i />
          {busy}
          <Icon label="Cancel loading" onClick={cancel}>
            <X />
          </Icon>
        </div>
      )}
      {error && (
        <div className="status error" role="alert">
          {error}
          <Icon label="Dismiss error" onClick={() => setError("")}>
            <X />
          </Icon>
        </div>
      )}
      {modal && (
        <Modal
          title={modal}
          close={() => open("")}
          wide={modal === "Data library"}
        >
          {modal === "Data library" && <Library load={load} open={open} />}
          {modal === "Import data" && <Import choose={choose} />}
          {modal === "ML prediction" && <Predict load={load} open={open} />}
          {modal === "Documentation" && <Docs m={m} s={s} api={api} />}
          {modal === "Export" && (
            <Export {...{ api, m, s, unit, selection, Select, p, set }} />
          )}
          {modal === "Structure settings" && (
            <>
              <div className="field">
                Supercell{" "}
                <b>{countAtoms(m, p.reps).toLocaleString("en-US")} atoms</b>
              </div>
              <div className="numbers">
                {p.reps.map((x, i) => (
                  <label key={i}>
                    {"abc"[i]}
                    <input
                      aria-label={"Repeat " + "abc"[i]}
                      type="number"
                      min="1"
                      max="60"
                      value={x}
                      onChange={(e) => {
                        const r = p.reps.slice();
                        r[i] = Math.max(
                          1,
                          Math.min(60, Math.trunc(+e.target.value)),
                        );
                        if (countAtoms(m, r) <= 100000) set("reps", r);
                      }}
                    />
                  </label>
                ))}
              </div>
              <p>
                Up to 100,000 displayed atoms. Bonds are hidden above 24,000
                atoms.
              </p>
              <div className="field">
                Atom radius <b>{p.radius.toFixed(2)}×</b>
              </div>
              <Range
                label="Atom radius"
                value={p.radius}
                set={(v) => set("radius", v)}
                min={0.4}
                max={1.6}
                step={0.05}
              />
              <div className="field">
                Bond cutoff <b>{p.cutoff.toFixed(2)}× covalent radii</b>
              </div>
              <Range
                label="Bond cutoff"
                value={p.cutoff}
                set={(v) => set("cutoff", v)}
                min={0.75}
                max={1.5}
                step={0.01}
              />
              <div className="field">
                View along{" "}
                {["x", "y", "z"].map((x, j) => (
                  <button
                    className="btn outline"
                    key={x}
                    onClick={() => {
                      api.current.reset(
                        [
                          [-Math.PI / 2, 0, 0],
                          [Math.PI, 0, 0],
                          [0, Math.PI / 2, 0],
                        ][j],
                      );
                      open("");
                    }}
                  >
                    {x}
                  </button>
                ))}
              </div>
              <button className="btn primary full" onClick={() => open("")}>
                Done
              </button>
            </>
          )}
          {modal === "Select mode" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget);
                select({ i: +form.get("q") - 1, b: +form.get("b") - 1 });
                open("");
              }}
            >
              <label className="field">
                q point (1–{m.q.length})
                <input
                  type="number"
                  name="q"
                  min="1"
                  max={m.q.length}
                  required
                  defaultValue={i + 1}
                />
              </label>
              <label className="field">
                Mode (1–{m.nb})
                <input
                  type="number"
                  name="b"
                  min="1"
                  max={m.nb}
                  required
                  defaultValue={b + 1}
                />
              </label>
              <p>
                Selected frequency{" "}
                {(m.freq[i * m.nb + b] * units[unit]).toFixed(5)} {unit}
              </p>
              <button className="btn primary full">Apply</button>
            </form>
          )}
        </Modal>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
