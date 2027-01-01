import { expandedSources, methods } from "./expandedCatalog.js";
import {
  loadCatalog,
  linkedSpectrum,
  currentCatalog,
  subscribe,
  matchRows,
  filters,
  isBand,
} from "./library.js";
import { warmReader, suggest, readArchive, cancelArchive } from "./archive.js";
import { modeFile } from "./modeFile.js";
import { CellLine, CellDetails, Group, useSymmetry } from "./Cell.jsx";
import { groupAt } from "./symmetry.js";
import Phonix, { DensityOfStates } from "./Phonix.jsx";
import { variant, subscript, unreliablePath } from "./catalog";
import Models from "./Models.jsx";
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
  AudioWaveform,
  Gem,
  Waypoints,
  Move3D,
  BookOpen,
  LibraryBig,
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
import Crystal, { useCrystalGeometry } from "./Crystal.jsx";
import BondPairs from "./BondPairs.jsx";
import { bondLimit, defaultCutoff } from "./bonds.js";
import { units } from "./data.js";
import { countAtoms } from "./crystal.js";
import { displayMode } from "./displayCell.js";
import LineSettings, { lineDefaults } from "./LineSettings.jsx";
import { boundaryImages, repeatRange } from "./boundary.js";
import { paletteNames } from "./crystalPalette.js";
import Boundary from "./Boundary.jsx";
import { defaultCenter, polyLimit } from "./polyhedra.js";
import {
  sources,
  record,
  featured,
  repo,
  credit,
  by,
  pxUrl,
  originalRecord,
} from "./catalog.js";
import { Appearance, useAppearance } from "./Appearance.jsx";
import Export from "./Export.jsx";

const Credits = React.lazy(() => import("./Credits.jsx"));
const creditsRoute = () => /^#sources(?:-|$)/.test(window.location.hash);
const Spectroscopy = React.lazy(() => import("./Activity.jsx"));
const Frozen = React.lazy(() => import("./Frozen.jsx"));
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
function Range({ id, label, value, min, max, step, set }) {
  return (
    <input
      id={id}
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
function Header({ open, appearance, inert, credits }) {
  const showViewer = () => {
    open("");
    if (credits) window.location.hash = "visualizer";
  };
  return (
    <header inert={inert}>
      <div className="navwrap">
        <button className="brand" onClick={showViewer}>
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
        <nav aria-label="Main">
          <button
            className={!credits ? "active" : undefined}
            aria-current={!credits ? "page" : undefined}
            onClick={showViewer}
          >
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
          <a
            className={"creditsTab" + (credits ? " active" : "")}
            href="#sources"
            aria-label="Sources & Credits"
            aria-current={credits ? "page" : undefined}
          >
            <LibraryBig size={20} aria-hidden="true" />
            <span>
              <span className="longTab">Sources &amp; </span>Credits
            </span>
          </a>
        </nav>
        <div className="links">
          <Appearance {...appearance} />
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
  const [detail, setDetail] = useState(null),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState("All sources"),
    [accessFilter, setAccess] = useState("With spectra"),
    [method, setMethod] = useState("All methods"),
    [catalog, setCatalog] = useState(currentCatalog),
    [page, setPage] = useState(0),
    [error, setError] = useState("");
  useEffect(() => {
    const unsubscribe = subscribe(setCatalog);
    warmReader();
    loadCatalog().catch(() =>
      setError("Index unavailable. Reopen the library to retry."),
    );
    return () => {
      unsubscribe();
      suggest(null);
    };
  }, []);
  const groups = catalog?.groups;
  const result = useMemo(
    () =>
      catalog ? matchRows(catalog, query, filter, accessFilter, method) : [],
    [catalog, query, filter, accessFilter, method],
  );
  const bandCount = useMemo(
    () => result.reduce((n, row) => n + Number(isBand(row)), 0),
    [result],
  );
  const hasMetadata = useMemo(
    () =>
      catalog &&
      result.length === 0 &&
      ["With spectra", "Bands only"].includes(accessFilter) &&
      matchRows(catalog, query, filter, "Metadata only", method).length > 0,
    [catalog, result, query, filter, accessFilter, method],
  );
  const start =
    Math.min(page, Math.max(0, Math.ceil(result.length / 8) - 1)) * 8;
  // A single exact match is often chosen with the keyboard or a tap,
  // without any pointer hover. Only warm its small archive file.
  const exactUrl =
    result.length === 1 &&
    !detail &&
    (query.trim().toLowerCase() === result[0].base ||
      query.trim().toLowerCase() === result[0].lower) &&
    result[0][7] === "archive"
      ? result[0].archive.url
      : null;
  useEffect(() => {
    if (!exactUrl) return;
    suggest(exactUrl, 175);
    return () => suggest(null);
  }, [exactUrl]);
  function openRecord(target) {
    const group = groupAt(groups, target.source, target.id);
    load({ ...target, catalogGroup: group?.number ? group : null });
  }
  if (detail) {
    if (detail.expanded) {
      const e = detail.expanded,
        src = expandedSources[e.source],
        bands = catalog.byId.get(detail.base).filter(isBand);
      return (
        <div className="expandedDetail">
          <button className="inline" onClick={() => setDetail(null)}>
            ← Back to library
          </button>
          <h3>
            {subscript(e.formula)} · mp-{e.id}
          </h3>
          <p>
            <b>
              {src.name} · {src.method}
            </b>{" "}
            — {src.description}
          </p>
          <p>
            Reported space group: <Group number={e.sg} />
          </p>
          {e.status && (
            <p>
              Original workflow label:{" "}
              <b>{e.status === "Stable" ? "Stable" : "Unstable"}</b> (MLP).
            </p>
          )}
          <p>
            Original file: <code>{e.original}</code>
          </p>
          <p>This record has no spectrum in Studio yet.</p>
          {bands.length > 0 && (
            <div className="otherSpectra">
              <strong>Available spectra for {detail.base}</strong>
              {bands.map((r) => (
                <button
                  className="btn outline"
                  key={r[2] + r[0]}
                  onClick={() =>
                    openRecord(r[7] === "archive" ? r.archive : record(r))
                  }
                >
                  {sources[r[2]]} · {methods[r[2]]}
                  {r[2] === "PX" && " · " + variant(r[0])}
                  <ChevronRight size={15} />
                </button>
              ))}
            </div>
          )}
          <a
            className="btn outline"
            href={src.url}
            target="_blank"
            rel="noreferrer"
          >
            Open original dataset <ExternalLink size={15} />
          </a>
          <p className="explain">
            {src.citation} · <a href={by}>CC BY 4.0</a>
          </p>
        </div>
      );
    }
    const records = catalog.byId.get(detail.base);
    const latest = records.find((r) => r[2] === "PX" && r[0] === detail[0]);
    return (
      <Phonix
        row={latest || detail}
        close={() => setDetail(null)}
        load={openRecord}
        group={groupAt(groups, "PX", detail[0])}
        alternates={records.filter((r) => r[2] !== "PX" && isBand(r))}
      />
    );
  }
  return (
    <>
      <div className="filters">
        <label className="search">
          <Search />
          <input
            autoFocus
            aria-label="Formula, element, MP ID or space group"
            placeholder="Formula, MP ID or space group"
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
          options={[
            "All sources",
            "Phonix",
            "Materials Project",
            "PhononDB",
            expandedSources.MPH.name,
            expandedSources.MP40.name,
          ]}
        />
        <Select
          value={method}
          set={(v) => {
            setMethod(v);
            setPage(0);
          }}
          label="Calculation method"
          options={["All methods", "DFT", "MLP"]}
        />
        <Select
          value={accessFilter}
          set={(v) => {
            setAccess(v);
            setPage(0);
          }}
          label="Availability"
          options={filters}
        />
      </div>
      <div className="pager">
        <span>
          {error ||
            (!catalog
              ? "Loading catalog…"
              : result.length.toLocaleString("en-US") + " records")}
        </span>
        <span className="coverage" title="Dispersions in the current search">
          {catalog &&
          result.length > 0 &&
          bandCount !== result.length &&
          accessFilter !== "Metadata only" &&
          accessFilter !== "DOS only"
            ? bandCount.toLocaleString("en-US") + " with bands"
            : null}
        </span>
        <span>
          {result.length ? start + 1 : 0}–{Math.min(start + 8, result.length)}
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
      <div className="columnNames">
        <span>Formula</span>
        <span>MP ID</span>
        <span>Space group</span>
        <span>Source</span>
        <span>Availability</span>
      </div>
      <div className="records">
        {result.slice(start, start + 8).map((r) => {
          const [id, f, s, t, file, , info, access] = r;
          const group = groupAt(groups, s, id);
          const preview = !isBand(r);
          const archive =
            !!r.archive &&
            (access === "archive" ||
              accessFilter === "Archive bands" ||
              accessFilter === "Imaginary modes");
          const target = archive ? r.archive : preview ? null : record(r);
          const label = preview
            ? access === "dos"
              ? "DOS only"
              : access === "metadata"
                ? "No bands"
                : "Details"
            : archive
              ? "Bands"
              : file
                ? "Full modes"
                : "Load bands";
          const go = () => (target ? openRecord(target) : setDetail(r));
          return (
            <div className="recordline" key={s + id}>
              <button
                className="record"
                onClick={go}
                onPointerEnter={(e) => {
                  if (archive && e.pointerType === "mouse") suggest(target.url);
                }}
                onPointerLeave={() => suggest(null)}
                onFocus={() => archive && suggest(target.url)}
                onBlur={() => suggest(null)}
                onPointerDown={() => archive && suggest(target.url, 0)}
              >
                <b title={f}>{subscript(f)}</b>
                <code>mp-{id.split("-")[0]}</code>
                <span
                  className="groupColumn"
                  title={group?.kind || "Not assigned"}
                >
                  {group?.options ? (
                    group.options.map((n) => (
                      <span key={n}>
                        <Group number={n} />
                      </span>
                    ))
                  ) : (
                    <Group number={group?.number} />
                  )}
                  {group?.reference && <sup>*</sup>}
                </span>
                <span className="rowSource">
                  {s === "MP40" ? (
                    <>
                      <span className="longName">PhononBench-MP40</span>
                      <span className="shortName" title="PhononBench-MP40">
                        MP40
                      </span>
                    </>
                  ) : (
                    sources[s]
                  )}{" "}
                  <span className={"methodTag " + methods[s]?.toLowerCase()}>
                    {methods[s]}
                  </span>
                  {r.expanded?.status && (
                    <small>
                      {r.expanded.status === "Stable" ? "Stable" : "Unstable"}
                      <span className="longName"> · MatterSim</span>
                    </small>
                  )}
                  {s !== "PX" && (
                    <small className="narrow-access" aria-hidden="true">
                      {label}
                    </small>
                  )}
                  {s === "PX" && (
                    <small>
                      {variant(id)}
                      {archive ? " · Archive" : ""}
                      <span className="narrow-access"> · {label}</span>
                    </small>
                  )}
                </span>
                <span
                  className={
                    "availability " +
                    (preview ? "summary" : archive ? "archived" : "")
                  }
                >
                  {label}
                  <ChevronRight />
                </span>
              </button>
              {expandedSources[s] && (
                <a
                  className="icon"
                  title="Open original dataset"
                  aria-label={"Open " + sources[s] + " source"}
                  href={expandedSources[s].url}
                  target="_blank"
                  rel="noreferrer"
                >
                  <ExternalLink />
                </a>
              )}
              {s === "PX" && (
                <a
                  className="icon"
                  title={
                    archive
                      ? "Phonix v2026.03.28 on Hugging Face"
                      : "Revised Phonix page"
                  }
                  aria-label={"Open Phonix source mp-" + id}
                  href={archive ? originalRecord(target) : pxUrl(id)}
                  target="_blank"
                  rel="noreferrer"
                >
                  <ExternalLink />
                </a>
              )}
            </div>
          );
        })}
        {catalog &&
          !result.length &&
          (hasMetadata ? (
            <p className="noSpectrum">
              No spectrum is available for this selection yet.{" "}
              <button
                className="inline"
                onClick={() => {
                  setAccess("Metadata only");
                  setPage(0);
                }}
              >
                Show matching metadata
              </button>
            </p>
          ) : (
            <p>
              No matching calculations. Try another formula, MP ID or source.
            </p>
          ))}
      </div>
      {accessFilter === "Imaginary modes" && (
        <p className="explain">
          Frequencies below −0.1 cm⁻¹ on the sampled path. MP40 uses a separate
          workflow threshold for its stability labels.
        </p>
      )}
      <details className="libraryHelp">
        <summary>Search tips and data sources</summary>
        <p className="explain">
          Search by element (Co), formula, MP ID, #216 or F-43m. An asterisk
          marks a space group from another source. Two groups indicate different
          archive variants.
        </p>
        <p className="explain">
          With spectra includes dispersions and DOS. Choose Bands only for
          dispersions and Full modes for vibrations. Metadata only shows records
          without spectra. Phonix archive bands predate the Born charge
          correction. MP40 stability labels come from the MatterSim workflow.
        </p>
        <a className="inline" href="#sources-data" onClick={() => open("")}>
          Sources, licenses and attribution
        </a>
      </details>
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
function Docs({ m, s, api, close }) {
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
      <h3>IR &amp; Raman</h3>
      <p>
        Analyze the current crystal, enter occupied Wyckoff sites or load a CIF
        or POSCAR. The Al₂O₃ example shows how to read the site contributions
        and allowed tensor components. Only a Γ point with eigenvectors can
        identify the symmetry of an individual branch. Selection rules alone
        give no peak intensities.
      </p>
      <h3>Frozen phonon</h3>
      <p>
        For a first scan, choose ML prediction → CHGNet → BaTiO3 at 0% strain,
        then Frozen phonon → Lowest imaginary. Set the signed displacement range
        in Å and download the POSCAR and CIF series. Import fixed-cell total
        energies in eV per supercell or run NEP89 on this device. A degenerate
        mode can have several distinct displacement directions. Check candidate
        minima with DFT.
      </p>
      <h3>Crystal figures</h3>
      <p>
        Under Structure settings → Line styles, set the cell outline and bond
        appearance separately. The Internal cell edges option divides the
        supercell into individual cells. Color bonds by atom splits each bond at
        its midpoint. Use Display boundary → Include upper faces, then Apply
        range, to show periodic copies on the upper faces.
      </p>
      <p>
        In Bond pairs, uncheck unwanted element pairs or set inclusive distance
        limits in Å. Use Only to isolate one pair. These controls change the
        drawing and figures while preserving the original calculation. Toggle
        Polyhedra and choose a center and neighbor shell in Structure settings.
        Export → Crystal image gives a print-resolution PNG or an SVG with
        editable arrows over a raster crystal. Mode GIF renders a complete
        cycle. Auto phase selects the largest combined projected displacement.
      </p>
      <h3>Sources and reuse</h3>
      <p>
        <a href="#sources" onClick={close}>
          Sources &amp; Credits
        </a>{" "}
        lists dataset citations, model versions, software, color palettes and
        contact information.
      </p>
      <p>
        TMM Group and Phonon Studio contributors release the original code under
        the{" "}
        <a
          href={
            import.meta.env.DEV ? repo + "/blob/main/LICENSE" : "./LICENSE.txt"
          }
        >
          Phonon Studio license (BSD-3-Clause)
        </a>
        . Third-party software, fonts, data and model weights have separate
        terms.
      </p>
      <p>
        Include the creator, source, license and changes in your publication. No
        endorsement is implied.{" "}
        <a href={repo + "/blob/main/DATA.md"}>Data notices</a> ·{" "}
        <a href="https://github.com/henriquemiranda/phononwebsite">
          Phononwebsite
        </a>{" "}
        by H. P. C. Miranda et al. ·{" "}
        <a href="./phononwebsite-LICENSE.txt">
          Phononwebsite license (BSD-3-Clause)
        </a>{" "}
        · <a href="./licenses.txt">Package licenses</a>.
      </p>
      <h3>Structure details</h3>
      <p>
        Select the space group under Crystal structure for both the input and
        conventional cells. The browser uses{" "}
        <a href="https://github.com/spglib/moyo">Moyo</a> on the equilibrium
        sites with a starting tolerance of 0.001 Å. Check assignments near
        symmetry-breaking distortions. See the{" "}
        <a href="./moyo-license.txt">Moyo</a> and{" "}
        <a href="./spglib-license.txt">spglib</a> notices, plus{" "}
        <a href="./crystal-palette-license.txt">element color scheme credits</a>
        .
      </p>
    </div>
  );
}
const defaults = {
  ...lineDefaults,
  basis: null,
  play: !matchMedia("(prefers-reduced-motion: reduce)").matches,
  amplitude: 0.16,
  speed: 1,
  style: "Ball and stick",
  scheme: "Studio",
  ranges: null,
  closed: false,
  vectors: false,
  polyhedra: false,
  polyCenter: "",
  polyShell: 1.18,
  polyOpacity: 0.34,
  bonds: true,
  cell: true,
  radius: 1,
  cutoff: defaultCutoff,
  bondRules: {},
  reps: [3, 3, 2],
};
function App() {
  const appearance = useAppearance();
  const [credits, setCredits] = useState(creditsRoute);
  const [modal, open] = useState(""),
    [exportConventional, setExportConventional] = useState(false),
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
    transfer = useRef(null),
    active = useRef(null),
    req = useRef(0),
    focusOrigin = useRef(null);
  React.useLayoutEffect(() => {
    const origin = focusOrigin.current;
    if (!origin) return;
    // The expanded view uses the same controls and WebGL canvas. Restore the
    // document position after taking the workspace out of flow on narrow screens.
    if (!wide) {
      window.scrollTo(0, origin.scrollY);
      focusOrigin.current = null;
    }
    origin.button.focus({ preventScroll: true });
  }, [wide]);
  useEffect(() => {
    function navigate() {
      const next = creditsRoute();
      setCredits(next);
      open("");
      expand("");
      if (!next || window.location.hash === "#sources") window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  useEffect(() => {
    document.title = credits
      ? "Sources & Credits · Phonon Studio"
      : "Phonon Studio · TMM Group";
  }, [credits]);
  const { m, s } = state;
  const symmetry = useSymmetry(m);
  const set = (k, v) =>
    change((prev) => ({
      ...prev,
      ...(k === "reps"
        ? {
            ranges: null,
            closed: prev.ranges ? false : prev.closed,
            basis: conventional ? "Conventional" : "Input",
          }
        : {}),
      [k]: v,
    }));
  const cancel = (keepPrefetch = false) => {
    transfer.current?.abort();
    transfer.current = null;
    loading.current?.terminate();
    if (keepPrefetch !== true) cancelArchive();
    loading.current = null;
    setBusy("");
  };
  const load = useCallback((source, example = false) => {
    cancel(!!source.archiveId);
    open("");
    setError("");
    expand("");
    const archived = !!source.archiveId;
    const w = archived
      ? { terminate: cancelArchive }
      : new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
    loading.current = w;
    const message =
      source.source === "ML"
        ? "Solving phonon modes"
        : "Loading " + (source.formula || source.title);
    setBusy(message + "…");
    const fail = (msg) => {
      if (loading.current !== w && active.current !== w) return;
      setError(msg);
      if (loading.current === w) cancel();
    };
    function ready(m) {
      if (loading.current !== w) return;
      req.current++;
      active.current?.terminate();
      active.current = m.vectors ? w : null;
      if (!m.vectors && !archived) w.terminate();
      loading.current = null;
      setState({ m, s: { ...source, formula: source.formula || m.formula } });
      // Preserve a direct, method-specific link for public expanded spectra.
      // Private imports and model inputs are never written to the URL.
      const url = new URL(window.location.href);
      // The figure uses the second Γ, reached along K–Γ. The two Γ limits
      // can have different longitudinal eigenvectors in polar materials.
      const gamma =
        example && m.vectors && m.nb === 6
          ? m.q.findLastIndex((q) => q.every((x) => Math.abs(x) < 1e-8))
          : -1;
      if (gamma < 0 && url.searchParams.get("example") === "gaas-gamma")
        url.searchParams.delete("example");
      if (creditsRoute() && source.fromCredits) {
        url.hash = "";
        setCredits(false);
        window.scrollTo(0, 0);
      }
      if (expandedSources[source.source] && /^\d+$/.test(source.id)) {
        url.searchParams.set("source", source.source);
        url.searchParams.set("id", "mp-" + source.id);
      } else if (["MPH", "MP40"].includes(url.searchParams.get("source"))) {
        url.searchParams.delete("source");
        url.searchParams.delete("id");
      }
      if (url.href !== window.location.href)
        history.replaceState(history.state, "", url);
      setVector(null);
      setBusy("");
      change((prev) => ({
        ...defaults,
        ...Object.fromEntries(
          Object.keys(lineDefaults).map((k) => [k, prev[k]]),
        ),
        scheme: prev.scheme,
        cell: prev.cell,
        closed: !m.vectors && m.types.length <= 2048,
        vectors: gamma >= 0,
        reps:
          m.types.length <= 3
            ? [3, 3, 2]
            : m.types.length < 16
              ? [2, 2, 2]
              : [1, 1, 1],
      }));
      select(
        gamma >= 0
          ? { i: gamma, b: 5 }
          : { i: Math.floor(m.q.length * 0.16), b: Math.min(4, m.nb - 1) },
      );
    }
    if (archived) {
      readArchive(source.url).then(ready, (e) => {
        if (e.name !== "AbortError") fail(e.message);
      });
      return;
    }
    w.onerror = (e) =>
      fail(e.message || "The data worker stopped. Try a smaller input.");
    w.onmessage = ({ data }) => {
      if (w !== loading.current && w !== active.current) return;
      if (data.error) return fail(data.error);
      if (data.progress !== undefined)
        return setBusy(message + " · " + Math.round(100 * data.progress) + "%");
      if (data.meta) ready(data.meta);
      else if (data.key === req.current && w === active.current)
        setVector({ vector: data.vector, q: data.q, i: data.i, b: data.b });
    };
    // Fetch immediately while the browser starts the parser worker.
    // Blob cloning preserves a file-backed representation for large inputs.
    const controller = new AbortController();
    transfer.current = controller;
    modeFile(source, controller.signal)
      .then((file) => {
        if (loading.current !== w || controller.signal.aborted) return;
        transfer.current = null;
        w.postMessage({
          load: true,
          file,
          sample: file === null,
          strain: source.strain,
        });
      })
      .catch((e) => {
        if (!controller.signal.aborted) fail(e.message);
      });
  }, []);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const source = params.get("source");
    const id = /^mp-(\d+)$/.exec(params.get("id"))?.[1];
    if (["MPH", "MP40"].includes(source) && id) {
      const pending = { terminate() {} };
      loading.current = pending;
      setBusy("Looking up mp-" + id + "…");
      linkedSpectrum(source, id)
        .then((row) => {
          if (loading.current !== pending) return;
          if (!row)
            throw Error(
              "No spectrum for mp-" +
                id +
                " in " +
                sources[source] +
                ". Open Data library for other records.",
            );
          const group = groupAt(currentCatalog().groups, source, id);
          load({ ...record(row), catalogGroup: group?.number ? group : null });
        })
        .catch((err) => {
          if (loading.current !== pending) return;
          loading.current = null;
          setBusy("");
          setError(err.message || "Could not open this spectrum.");
        });
    } else load(record(featured[0]), params.get("example") === "gaas-gamma");
    return () => {
      transfer.current?.abort();
      loading.current?.terminate();
      active.current?.terminate();
      loading.current = null;
    };
  }, [load]);
  useEffect(() => {
    if (credits || !m || navigator.connection?.saveData) return;
    const timeout = setTimeout(() => loadCatalog().catch(() => {}), 650);
    return () => clearTimeout(timeout);
  }, [!!m, credits]);
  const { i, b } = selection;
  const currentVector = vector?.i === i && vector?.b === b ? vector : null;
  const analysisProps = {
    m,
    s,
    selection,
    vector: currentVector,
    select,
    unit,
  };
  // Change only the display basis. All q labels, file data, symmetry
  // assignments and frozen-phonon coordinates stay in their input basis.
  const conventional =
    !!symmetry?.display &&
    (modal === "Export"
      ? exportConventional
      : p.basis
        ? p.basis === "Conventional"
        : !m?.vectors);
  const shown = conventional ? symmetry.display : m;
  const motion = useMemo(
    () => displayMode(conventional ? shown : null, currentVector),
    [conventional, shown, currentVector],
  );
  const displayAtoms = useMemo(
    () =>
      !shown?.types.length
        ? 0
        : p.ranges || p.closed
          ? boundaryImages(shown, p.ranges ?? repeatRange(p.reps), p.closed)
              .count
          : countAtoms(shown, p.reps),
    [shown, p.reps, p.ranges, p.closed],
  );
  const repeatFits = (reps) =>
    p.closed && !p.ranges
      ? !!boundaryImages(shown, repeatRange(reps), true).count
      : countAtoms(shown, reps) <= 100000;
  const chooseBasis = (basis) => {
    const model = basis === "Conventional" ? symmetry.display : m;
    change((prev) => ({
      ...prev,
      basis,
      ranges: null,
      reps: boundaryImages(model, repeatRange(prev.reps), prev.closed).count
        ? prev.reps
        : [1, 1, 1],
    }));
  };
  const allowPoly = m?.types.length > 0 && displayAtoms <= polyLimit;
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
      if (credits || modal || !m || e.defaultPrevented) return;
      if (e.key === "Escape" && wide) {
        expand("");
        return;
      }
      if (["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)) return;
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
  // Opening the library must not redraw an unchanged static supercell.
  const playing =
    !credits &&
    !!m?.vectors &&
    p.play &&
    wide !== "plot" &&
    !busy &&
    (!modal || modal === "Export");
  const viewing = useMemo(
    () => ({
      ...p,
      displayAtoms,
      conventional,
      polyhedra: p.polyhedra && allowPoly,
      theme: appearance.theme,
      play: playing,
    }),
    [p, appearance.theme, playing, allowPoly, displayAtoms, conventional],
  );
  const geometry = useCrystalGeometry(shown, viewing);
  // Offer the first shell explicitly, without silently changing a chemical
  // cutoff, connecting unlike pairs or overriding the user's existing rules.
  const nearest =
    geometry?.pairs?.length === 1 &&
    !geometry.bondWarning &&
    !geometry.poly &&
    !geometry.bonds.length &&
    !Object.keys(p.bondRules).length &&
    p.cutoff === defaultCutoff &&
    Number.isFinite(geometry.pairs[0].nearest) &&
    geometry.pairs[0].nearest > geometry.pairs[0].max
      ? geometry.pairs[0]
      : null;
  function showNearest() {
    set("bondRules", {
      [nearest.key]: { max: Math.ceil(nearest.nearest * 1e5) / 1e5 },
    });
  }
  const modeTitle = "Mode " + (b + 1) + " / " + m?.nb;
  const reps = p.ranges ? "Custom range" : p.reps.join(" × ");
  const disabled = !m?.types.length;
  const full = (key) => (
    <Icon
      label={wide === key ? "Exit expanded view" : "Expand " + key}
      aria-haspopup="dialog"
      aria-expanded={wide === key}
      onClick={(e) => {
        if (!wide)
          focusOrigin.current = {
            button: e.currentTarget,
            scrollY: window.scrollY,
          };
        expand(wide ? "" : key);
      }}
    >
      {wide === key ? <Minimize /> : <Maximize />}
    </Icon>
  );
  const loadFromDialog = credits
    ? (source) => load({ ...source, fromCredits: true })
    : load;
  const display = s?.formula && subscript(s.formula);
  return (
    <>
      <Header
        open={open}
        appearance={appearance}
        inert={!!wide}
        credits={credits}
      />
      {credits && (
        <React.Suspense fallback={<main role="status">Loading sources…</main>}>
          <Credits />
        </React.Suspense>
      )}
      <main
        hidden={credits}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          choose(e.dataTransfer.files[0]);
        }}
      >
        <div className="top" inert={!!wide}>
          <div className="material">
            <button
              onClick={() => open("Data library")}
              aria-label="Change material"
            >
              <span className="box">
                <Box />
              </span>
              <strong title={s?.formula}>{display || "Phonon Studio"}</strong>
              <ChevronDown />
            </button>
            <em />
            <span className="title">{s?.title}</span>
            {s?.id && (
              <button className="ident" onClick={() => open("Documentation")}>
                mp-{s.id.split("-")[0]}
              </button>
            )}
            {s?.source && s.source !== "ML" && (
              <button
                className={"methodTag " + methods[s.source]?.toLowerCase()}
                onClick={() => open("Documentation")}
              >
                {methods[s.source] || "Unspecified"}
              </button>
            )}
            {s?.source === "ML" && (
              <button className="pred" onClick={() => open("ML prediction")}>
                ML estimate
              </button>
            )}
          </div>
          <div className="analysisActions">
            <button disabled={!m} onClick={() => open("IR & Raman")}>
              <AudioWaveform />
              IR &amp; Raman
            </button>
            <button disabled={!m} onClick={() => open("Frozen phonon")}>
              <Move3D />
              Frozen phonon
            </button>
          </div>
          <div className="actions">
            <button className="btn outline" onClick={() => open("Import data")}>
              <Upload />
              Import data
            </button>
            <button
              disabled={!m}
              className="btn primary"
              onClick={() => {
                // Hold the current display basis if symmetry finishes mid-export.
                setExportConventional(conventional);
                open("Export");
              }}
            >
              <Download />
              Export
              <ChevronDown size={17} />
            </button>
          </div>
        </div>
        {m && (
          <>
            {expandedSources[s.source] && (
              <div className="archiveNotice" inert={!!wide}>
                <Info size={16} />
                <span>
                  {s.source === "MP40"
                    ? "MatterSim-v1.0.0-5M · Phonopy reconstruction"
                    : "First-principles harmonic frequencies"}{" "}
                  · no eigenvectors.{" "}
                  {m.pathLabelSource &&
                    "Path labels: " + m.pathLabelSource + ". "}
                  {s.status &&
                    "Original workflow label: " +
                      (s.status === "Stable" ? "Stable" : "Unstable") +
                      "."}
                </span>
                <a
                  href={expandedSources[s.source].url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Original data <ExternalLink size={13} />
                </a>
              </div>
            )}
            {s.archiveId && (
              <div className="archiveNotice" inert={!!wide}>
                <Info size={16} />
                <span>
                  Phonix v2026.03.28 · archive ID mp-{s.archiveId} · Static
                  structure only. This archive predates the Born charge
                  correction.
                  {unreliablePath(s.spaceGroup)
                    ? " Verify high-symmetry labels for this space group."
                    : ""}
                </span>
                <div className="archiveLinks">
                  {s.hasDos && (
                    <button
                      className="inline"
                      onClick={() => open("Phonon density of states")}
                    >
                      View DOS
                    </button>
                  )}
                  <button
                    className="inline"
                    onClick={() => open("Import data")}
                  >
                    Import modes
                  </button>
                </div>
              </div>
            )}
            {!s.archiveId &&
              s.source === "PX" &&
              unreliablePath(s.spaceGroup) && (
                <p className="noticeText">{pxWarning}</p>
              )}
            <div
              className={wide ? "focusView wide-" + wide : undefined}
              role={wide ? "dialog" : undefined}
              aria-modal={wide ? true : undefined}
              aria-label={
                wide === "plot"
                  ? "Phonon dispersion"
                  : wide === "crystal"
                    ? "Crystal structure"
                    : undefined
              }
              onPointerDown={(e) => {
                if (wide && e.target === e.currentTarget) {
                  e.preventDefault();
                  expand("");
                }
              }}
            >
              <div className={"workspace" + (disabled ? " onlychart" : "")}>
                {!disabled && (
                  <section className="panel structure">
                    <div className="paneltop">
                      <h2>Crystal structure</h2>
                      {wide === "crystal" && (
                        <span className="focusMaterial">{display}</span>
                      )}
                      <button
                        className="polyToggle bondToggle"
                        aria-label="Bond pairs"
                        aria-haspopup="dialog"
                        data-custom={Object.keys(p.bondRules).length > 0}
                        title="Choose element pairs and bond distances"
                        onClick={() => open("Bond pairs")}
                      >
                        <Waypoints size={17} />
                        <span>Bond pairs</span>
                      </button>
                      <button
                        className="polyToggle"
                        aria-label="Polyhedra"
                        title={
                          allowPoly
                            ? "Toggle coordination polyhedra · Configure in Structure settings"
                            : "Reduce the supercell to 4,000 sites or fewer"
                        }
                        aria-pressed={p.polyhedra && allowPoly}
                        disabled={!allowPoly}
                        onClick={() => set("polyhedra", !p.polyhedra)}
                      >
                        <Gem size={17} />
                        <span>Polyhedra</span>
                      </button>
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
                    <CellLine
                      m={shown}
                      conventional={conventional}
                      result={symmetry}
                      open={open}
                      catalog={s.catalogGroup}
                    />
                    <Crystal
                      m={m}
                      g={geometry}
                      p={viewing}
                      vector={motion}
                      nearest={nearest}
                      showNearest={showNearest}
                      api={api}
                    />
                    <div className="panelbottom player">
                      {m.vectors ? (
                        <>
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
                          <Icon
                            label="Previous q point"
                            onClick={() => step(-1, 0)}
                          >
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
                        </>
                      ) : (
                        <span className="still">
                          Drag to rotate · Scroll to zoom
                        </span>
                      )}
                      <Box className="repeatIcon" />
                      <Select
                        label="Supercell"
                        value={reps}
                        options={[
                          ...new Set(
                            [
                              p.reps.join(" × "),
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
                              .filter((x) =>
                                repeatFits(x.split(" × ").map(Number)),
                              )
                              .concat(
                                p.ranges
                                  ? ["Custom range", "Custom…"]
                                  : ["Custom…"],
                              ),
                          ),
                        ]}
                        set={(v) =>
                          v === "Custom…" || v === "Custom range"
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
                    {wide === "plot" && (
                      <span className="focusMaterial">{display}</span>
                    )}
                    <Select
                      label="Frequency units"
                      options={Object.keys(units)}
                      value={unit}
                      set={setUnit}
                    />
                    {full("plot")}
                  </div>
                  <Chart
                    key={s.title + (s.id || "")}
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
                            .map((x) =>
                              (Math.abs(x) < 0.0005 ? 0 : x).toFixed(2),
                            )
                            .join(", ") +
                          ")"}
                    </button>
                  </div>
                </section>
              </div>
              {!disabled && (
                <section className={"strip" + (m.vectors ? "" : " stillstrip")}>
                  {m.vectors && (
                    <>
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
                    </>
                  )}
                  <Toggle
                    label="Bonds"
                    on={
                      p.bonds &&
                      p.style === "Ball and stick" &&
                      displayAtoms <= bondLimit
                    }
                    set={(v) => set("bonds", v)}
                    disabled={
                      p.style !== "Ball and stick" || displayAtoms > bondLimit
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
            </div>
            <footer inert={!!wide}>
              <a href="#sources-data">
                <Info size={15} />
                {s.source === "ML" ? s.title : sources[s.source]}
                {s.source === "PX"
                  ? " · Ohnishi et al. (2026) · CC BY 4.0"
                  : ""}{" "}
                · Sources &amp; Credits
              </a>
              <span>
                {m.q.length} q points · {m.nb} branches
                {!disabled
                  ? " · " + displayAtoms.toLocaleString("en-US") + " atoms"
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
          <Icon label="Cancel loading" onClick={() => cancel()}>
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
          wide={[
            "Data library",
            "Phonon density of states",
            "IR & Raman",
            "Frozen phonon",
          ].includes(modal)}
        >
          {modal === "Data library" && (
            <Library load={loadFromDialog} open={open} />
          )}
          {m && (modal === "IR & Raman" || modal === "Frozen phonon") && (
            <React.Suspense fallback={<p role="status">Loading analysis…</p>}>
              {modal === "IR & Raman" ? (
                <Spectroscopy {...analysisProps} />
              ) : (
                <>
                  <Frozen {...analysisProps} />
                  {!m.vectors && (
                    <div className="analysisFallback">
                      <button
                        className="inline"
                        onClick={() => open("Import data")}
                      >
                        Import a file with eigenvectors
                      </button>
                      <button
                        className="inline"
                        onClick={() => open("ML prediction")}
                      >
                        Explore a crystal example
                      </button>
                    </div>
                  )}
                </>
              )}
            </React.Suspense>
          )}
          {modal === "Phonon density of states" && s?.hasDos && (
            <DensityOfStates
              id={s.id}
              archiveId={s.archiveId}
              formula={s.formula}
            />
          )}
          {modal === "Import data" && <Import choose={choose} />}
          {modal === "ML prediction" && (
            <Models
              load={loadFromDialog}
              open={open}
              previous={s}
              Select={Select}
              Range={Range}
            />
          )}
          {modal === "Documentation" && (
            <Docs m={m} s={s} api={api} close={() => open("")} />
          )}
          {modal === "Export" && (
            <Export
              {...{
                api,
                m,
                s,
                unit,
                selection,
                Select,
                Toggle,
                Range,
                p,
                set,
                vector: motion,
              }}
            />
          )}
          {modal === "Structure details" && (
            <CellDetails
              m={m}
              s={s}
              result={symmetry}
              conventional={conventional}
            />
          )}
          {modal === "Bond pairs" && geometry && (
            <BondPairs
              g={geometry}
              p={p}
              change={change}
              close={() => open("")}
              Range={Range}
            />
          )}
          {modal === "Structure settings" && (
            <>
              <div className="field">
                Display cell
                {symmetry?.display ? (
                  <Select
                    label="Display cell"
                    value={conventional ? "Conventional" : "Input"}
                    options={["Input", "Conventional"]}
                    set={chooseBasis}
                  />
                ) : (
                  <b>Input</b>
                )}
              </div>
              <div className="field">
                Supercell <b>{displayAtoms.toLocaleString("en-US")} atoms</b>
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
                        if (repeatFits(r)) set("reps", r);
                      }}
                    />
                  </label>
                ))}
              </div>
              <p>
                Up to 100,000 displayed atoms. Bonds are hidden above 24,000
                atoms.
              </p>
              <LineSettings p={p} change={change} colors={geometry?.colors} />
              <Boundary
                key={p.reps.join(",") + conventional}
                m={shown}
                p={viewing}
                change={change}
              />
              <div className="field">
                Element colors
                <Select
                  label="Element color scheme"
                  value={p.scheme}
                  options={paletteNames}
                  set={(v) => set("scheme", v)}
                />
              </div>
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
              <button
                type="button"
                className="btn outline full bondSettings"
                onClick={() => open("Bond pairs")}
              >
                <Waypoints /> Bond pairs
              </button>
              {!viewing.polyhedra && (
                <>
                  <div className="field">
                    Auto cutoff <b>{p.cutoff.toFixed(2)}× covalent radii</b>
                  </div>
                  <Range
                    label="Bond cutoff"
                    value={p.cutoff}
                    set={(v) => set("cutoff", v)}
                    min={0.75}
                    max={1.5}
                    step={0.01}
                  />
                </>
              )}
              <div className="polySettings">
                <div className="field">
                  <Toggle
                    label="Polyhedra"
                    on={p.polyhedra && allowPoly}
                    set={(v) => set("polyhedra", v)}
                    disabled={!allowPoly}
                  />
                  <Select
                    label="Central element"
                    value={p.polyCenter || defaultCenter(m)}
                    disabled={!allowPoly}
                    options={[...new Set(m.types)]}
                    set={(v) =>
                      change((prev) => ({
                        ...prev,
                        polyCenter: v,
                        polyhedra: true,
                      }))
                    }
                  />
                </div>
                {allowPoly && p.polyhedra ? (
                  <>
                    <div className="field">
                      Neighbor shell
                      <b>{p.polyShell.toFixed(2)}× nearest distance</b>
                    </div>
                    <Range
                      label="Neighbor shell"
                      value={p.polyShell}
                      set={(v) => set("polyShell", v)}
                      min={1}
                      max={1.5}
                      step={0.01}
                    />
                    <div className="field">
                      Face opacity<b>{Math.round(p.polyOpacity * 100)}%</b>
                    </div>
                    <Range
                      label="Face opacity"
                      value={p.polyOpacity}
                      set={(v) => set("polyOpacity", v)}
                      min={0.08}
                      max={0.8}
                      step={0.01}
                    />
                  </>
                ) : null}
                <p>
                  {allowPoly
                    ? "Choose a central element. Periodic images complete the shell. Bonds connect the center to its neighbors."
                    : "Reduce the displayed structure to 4,000 atoms or fewer to enable polyhedra."}
                </p>
              </div>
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
