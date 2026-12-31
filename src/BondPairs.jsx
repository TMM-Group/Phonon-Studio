import React, { useState } from "react";
import { RotateCcw } from "lucide-react";
import { bondLimit, defaultCutoff } from "./bonds.js";
import "./bondPairs.css";

const pageSize = 16;
const numeric = (text, fallback) => (text === "" ? fallback : Number(text));

export default function BondPairs({ g, p, change, close, Range }) {
  const [drafts, setDrafts] = useState({});
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(0);
  const shell = !!g.poly?.fit,
    visible = g.poly?.fit ?? g;
  const { pairs, bondWarning } = visible;
  const { bondRules: rules } = p;
  const update = (changes) => change((prev) => ({ ...prev, ...changes }));
  if (g.n > bondLimit)
    return (
      <p>
        Reduce the displayed supercell to 24,000 atoms or fewer to edit bonds.
      </p>
    );
  if (!p.bonds || p.style !== "Ball and stick")
    return (
      <>
        <p>
          Show bonds in Ball and stick view to edit the distance ranges. Your
          pair settings will be kept.
        </p>
        <button
          className="btn primary full"
          onClick={() => update({ bonds: true, style: "Ball and stick" })}
        >
          Show bonds
        </button>
      </>
    );
  if (!pairs) return <p role="alert">{bondWarning}</p>;
  const matching = pairs.filter((row) =>
    [row.left, row.right].some((s) =>
      s.toLowerCase().startsWith(filter.trim().toLowerCase()),
    ),
  );
  const displayed = matching.slice(page * pageSize, (page + 1) * pageSize);
  const selected = pairs.filter((row) => row.enabled).length;

  function setRule(key, rule) {
    const next = { ...rules };
    if (rule && Object.keys(rule).length) next[key] = rule;
    else delete next[key];
    update({ bondRules: next });
  }
  function select(target) {
    const next = {};
    for (const row of pairs) {
      const rule = { ...rules[row.key] };
      if (target === "all" || target === row.key) delete rule.enabled;
      else rule.enabled = false;
      if (Object.keys(rule).length) next[row.key] = rule;
    }
    update({ bondRules: next });
  }
  function reset(key) {
    if (!key) {
      setDrafts({});
      update({ bondRules: {}, cutoff: defaultCutoff });
    } else {
      const next = { ...drafts };
      delete next[key];
      setDrafts(next);
      setRule(key, null);
    }
  }
  // Keep incomplete or crossed bounds out of the renderer. A cleared field
  // returns to the automatic bound, including when the global scale changes.
  function edit(row, side, input) {
    const { key, autoMax } = row;
    const rule = rules[key] ?? {};
    const draft = {
      min: String(rule.min ?? ""),
      max: String(rule.max ?? ""),
      ...drafts[key],
      [side]: input.validity.badInput ? "?" : input.value,
    };
    const min = numeric(draft.min, shell ? 0 : 0.1),
      max = numeric(draft.max, autoMax);
    draft.invalid = !(
      Number.isFinite(min) &&
      min >= 0 &&
      max >= min &&
      max > 0 &&
      (Number.isFinite(max) || (shell && !draft.max))
    );
    setDrafts({ ...drafts, [key]: draft });
    if (draft.invalid) return;
    const next = { ...rule };
    for (const bound of ["min", "max"]) {
      if (draft[bound] === "") delete next[bound];
      else next[bound] = Number(draft[bound]);
    }
    setRule(key, next);
  }

  const invalid = pairs.some((row) => row.enabled && drafts[row.key]?.invalid);
  const crossed = pairs.filter(
    (row) => row.enabled && !drafts[row.key]?.invalid && row.min > row.max,
  );
  return (
    <div className="bondEditor">
      <div className="pairSummary">
        <strong aria-live="polite">{visible.bonds.length / 2} bonds</strong>
        <span>
          {selected} of {pairs.length} pairs enabled
        </span>
        <span>
          {shell
            ? g.poly.center + " polyhedra"
            : g.explicit
              ? "Custom boundary"
              : g.reps.join(" × ")}
        </span>
      </div>
      <p>
        {shell
          ? "Filter center-to-vertex bonds, including periodic images. The faces stay intact."
          : "Set the distance range in Å for each pair in the displayed supercell."}{" "}
        Distances use the equilibrium structure.
      </p>
      {!shell && (
        <div className="pairScale">
          <label htmlFor="pairScale">Auto cutoff</label>
          <Range
            label="Auto cutoff"
            id="pairScale"
            value={p.cutoff}
            min={0.75}
            max={1.5}
            step={0.01}
            set={(cutoff) => update({ cutoff })}
          />
          <b>{p.cutoff.toFixed(2)}× radii</b>
        </div>
      )}
      <div className="pairTools">
        <button onClick={() => select("all")}>Select all</button>
        <button onClick={() => select("none")}>None</button>
        <button onClick={() => reset()}>
          <RotateCcw size={15} />
          Reset all
        </button>
      </div>
      {pairs.length > pageSize && (
        <input
          className="search"
          aria-label="Filter by element"
          placeholder="Filter by element"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            setPage(0);
          }}
        />
      )}
      <div className="pairTable">
        <div className="pairLine pairHead">
          <span>Pair</span>
          <span>Near (Å)</span>
          <span>Min (Å)</span>
          <span>Max (Å)</span>
          <span>Bonds</span>
          <span />
        </div>
        {displayed.map((row) => {
          const { key, left, right, enabled, nearest, autoMax, count } = row;
          const label = left + "–" + right;
          const rule = rules[key] ?? {},
            draft = drafts[key];
          return (
            <div
              key={key}
              className="pairLine pairRow"
              data-enabled={enabled}
              data-pair={key}
            >
              <div
                className="pairName"
                data-distance={
                  Number.isFinite(nearest) ? nearest.toFixed(3) + " Å" : ""
                }
              >
                <label>
                  <input
                    type="checkbox"
                    checked={enabled}
                    aria-label={label}
                    onChange={() => {
                      const next = { ...rule };
                      if (enabled) next.enabled = false;
                      else delete next.enabled;
                      setRule(key, next);
                    }}
                  />
                  {label}
                </label>
                <button
                  onClick={() => select(key)}
                  aria-label={"Only " + label}
                >
                  Only
                </button>
              </div>
              <span className="pairNear" title="Shortest separation up to 5 Å">
                {Number.isFinite(nearest) ? nearest.toFixed(3) : "—"}
              </span>
              {["min", "max"].map((side) => {
                const value = draft?.[side] ?? rule[side] ?? "";
                const hint =
                  side === "min"
                    ? shell
                      ? "0"
                      : "0.1"
                    : shell
                      ? "Shell"
                      : String(autoMax);
                return (
                  <input
                    key={side}
                    aria-label={
                      label +
                      (side === "min" ? " minimum" : " maximum") +
                      " (Å)"
                    }
                    type="number"
                    min={0}
                    step="any"
                    inputMode="decimal"
                    disabled={!enabled}
                    aria-invalid={
                      enabled && (!!draft?.invalid || row.min > row.max)
                    }
                    onKeyDown={(e) => {
                      if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
                      const value =
                        e.currentTarget.value === ""
                          ? row[side]
                          : Number(e.currentTarget.value);
                      if (!Number.isFinite(value)) return;
                      e.preventDefault();
                      e.currentTarget.value = String(
                        +Math.max(
                          0,
                          value + (e.key === "ArrowUp" ? 0.01 : -0.01),
                        ).toFixed(6),
                      );
                      edit(row, side, e.currentTarget);
                    }}
                    placeholder={hint}
                    value={value === "?" ? "" : value}
                    onChange={(e) => edit(row, side, e.target)}
                  />
                );
              })}
              <span className="pairCount">{count}</span>
              <button
                className="icon"
                onClick={() => reset(key)}
                title={"Reset " + label}
                aria-label={"Reset " + label}
                disabled={!rules[key] && !draft}
              >
                <RotateCcw size={15} />
              </button>
            </div>
          );
        })}
        {!matching.length && <p>No matching pairs.</p>}
      </div>
      {matching.length > pageSize && (
        <div className="pairPaging">
          <button disabled={!page} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <span>
            {page + 1} / {Math.ceil(matching.length / pageSize)}
          </span>
          <button
            disabled={(page + 1) * pageSize >= matching.length}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </div>
      )}
      {invalid && (
        <p role="alert">
          Use nonnegative distances with Min ≤ Max and Max above zero. Invalid
          ranges keep the last valid setting.
        </p>
      )}
      {crossed.length > 0 && (
        <p role="alert">
          The automatic range for{" "}
          {crossed.map((r) => r.left + "–" + r.right).join(", ")} is empty.
          Adjust Min or Max, or reset the row.
        </p>
      )}
      {bondWarning && <p role="alert">{bondWarning}</p>}
      <p className="pairHelp">
        Clear a field to use its automatic value. Near shows contacts up to 5 Å.
        Filters apply to this crystal and its image exports.
      </p>
      <button className="btn primary full" disabled={invalid} onClick={close}>
        Done
      </button>
    </div>
  );
}
