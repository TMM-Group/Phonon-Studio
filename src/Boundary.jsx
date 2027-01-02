import React, { useState } from "react";
import { Scan } from "lucide-react";
import { boundaryImages, repeatRange } from "./boundary.js";

export default function Boundary({ m, p, change }) {
  const current = p.ranges || repeatRange(p.reps);
  const [draft, setDraft] = useState(current);
  const [closed, setClosed] = useState(p.closed);
  const [error, setError] = useState("");
  function apply() {
    if (draft.flat().some((v) => v === ""))
      return setError("Enter all six bounds.");
    const ranges = draft.map((r) => r.map(Number));
    const result = boundaryImages(m, ranges, closed);
    if (result.error) return setError(result.error);
    change((prev) => ({
      ...prev,
      basis: p.conventional ? "Conventional" : "Input",
      ranges,
      closed,
    }));
    setError("");
  }
  function reset() {
    setDraft(repeatRange(p.reps));
    setClosed(false);
    setError("");
    change((prev) => ({ ...prev, ranges: null, closed: false }));
  }
  // Repeats can be edited in the adjacent controls. In ordinary repeat mode
  // always show their current limits until a user edits the draft.
  return (
    <section
      className="settingsGroup boundarySettings"
      aria-label="Display boundary"
    >
      <div className="settingsHead">
        <h3>
          <Scan />
          Display boundary
        </h3>
        <span>{p.ranges ? "Custom range" : "Supercell"}</span>
      </div>
      <p>
        Set fractional limits in the displayed cell. Negative values are
        allowed.
      </p>
      <div className="boundaryGrid">
        <span />
        <small>Minimum</small>
        <small>Maximum</small>
        {draft.map((row, i) => (
          <React.Fragment key={i}>
            <b>{"xyz"[i]}</b>
            {row.map((v, j) => (
              <input
                key={j}
                type="number"
                step="any"
                min="-100"
                max="100"
                aria-label={"xyz"[i] + (j ? " maximum" : " minimum")}
                value={v}
                onChange={(e) => {
                  setDraft((old) =>
                    old.map((r, k) =>
                      k === i
                        ? r.map((x, l) => (l === j ? e.target.value : x))
                        : r,
                    ),
                  );
                  setError("");
                }}
              />
            ))}
          </React.Fragment>
        ))}
      </div>
      <label className="boundaryCheck">
        <input
          type="checkbox"
          checked={closed}
          onChange={(e) => setClosed(e.target.checked)}
        />{" "}
        Include upper faces (periodic atoms)
      </label>
      {error && (
        <p role="alert" className="noticeText">
          {error}
        </p>
      )}
      <div className="boundaryActions">
        <button className="btn outline" onClick={reset}>
          Reset range
        </button>
        <button className="btn primary" onClick={apply}>
          Apply range
        </button>
      </div>
      <p>
        These limits only affect the view. Frozen-phonon exports use a separate
        supercell.
      </p>
    </section>
  );
}
