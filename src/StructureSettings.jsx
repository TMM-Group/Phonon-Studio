import React from "react";
import { Atom, Axis3D, Box, Gem, Waypoints } from "lucide-react";
import { cellLabel } from "./symmetry.js";
import LineSettings from "./LineSettings.jsx";
import Boundary from "./Boundary.jsx";
import { paletteNames } from "./crystalPalette.js";
import { defaultCenter } from "./polyhedra.js";
import "./structureSettings.css";

export default function StructureSettings({
  model,
  symmetry,
  p,
  colors,
  allowPoly,
  change,
  set,
  chooseBasis,
  repeatFits,
  api,
  open,
  Select,
  Range,
  Toggle,
}) {
  const original = cellLabel(symmetry);
  const sameType = original === "Conventional cell";
  const originalTitle = sameType
    ? "Original axes"
    : original || "Original cell";
  const standardTitle = sameType ? "Conventional axes" : "Conventional cell";
  return (
    <>
      <section className="settingsGroup" aria-label="Cell and supercell">
        <div className="settingsHead">
          <h3>
            <Box />
            Cell &amp; supercell
          </h3>
          <span>{p.displayAtoms.toLocaleString("en-US")} atoms</span>
        </div>
        <div className="field">
          Display cell
          {symmetry?.display ? (
            <Select
              label="Display cell"
              value={p.conventional ? "Conventional" : "Input"}
              options={["Input", "Conventional"]}
              labels={{ Input: originalTitle, Conventional: standardTitle }}
              set={chooseBasis}
            />
          ) : (
            <b>{originalTitle}</b>
          )}
        </div>
        <div className="numbers" role="group" aria-label="Supercell repeats">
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
                  r[i] = Math.max(1, Math.min(60, Math.trunc(+e.target.value)));
                  if (repeatFits(r)) set("reps", r);
                }}
              />
            </label>
          ))}
        </div>
        <p>Up to 100,000 atoms. Bonds are hidden above 24,000.</p>
      </section>
      <LineSettings p={p} change={change} colors={colors} />
      <Boundary
        key={p.reps.join(",") + p.conventional}
        m={model}
        p={p}
        change={change}
      />
      <section className="settingsGroup" aria-label="Atoms and bonds">
        <div className="settingsHead">
          <h3>
            <Atom />
            Atoms &amp; bonds
          </h3>
          <button type="button" onClick={() => open("Bond pairs")}>
            <Waypoints /> Bond pairs
          </button>
        </div>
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
        {!p.polyhedra && (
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
      </section>
      <section className="settingsGroup" aria-label="Polyhedra">
        <div className="settingsHead">
          <h3>
            <Gem />
            Polyhedra
          </h3>
          <Toggle
            label="Polyhedra"
            compact
            on={p.polyhedra}
            set={(v) => set("polyhedra", v)}
            disabled={!allowPoly}
          />
        </div>
        <div className="field">
          Central element
          <Select
            label="Central element"
            value={p.polyCenter || defaultCenter(model)}
            disabled={!allowPoly}
            options={[...new Set(model.types)]}
            set={(v) =>
              change((prev) => ({ ...prev, polyCenter: v, polyhedra: true }))
            }
          />
        </div>
        {p.polyhedra && (
          <>
            <div className="field">
              Neighbor shell <b>{p.polyShell.toFixed(2)}× nearest distance</b>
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
              Face opacity <b>{Math.round(p.polyOpacity * 100)}%</b>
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
        )}
        <p>
          {allowPoly
            ? "Periodic images complete the coordination shell around each center."
            : "Reduce the view to 4,000 atoms or fewer to enable polyhedra."}
        </p>
      </section>
      <section className="settingsGroup" aria-label="Cartesian view">
        <div className="settingsHead">
          <h3>
            <Axis3D />
            Cartesian view
          </h3>
          <div className="cartesianViews">
            {["x", "y", "z"].map((x, j) => (
              <button
                type="button"
                className="btn outline"
                key={x}
                title={"View along Cartesian " + x}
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
        </div>
        <p>
          Use a, b and c in the crystal viewer to look along the lattice
          vectors.
        </p>
      </section>
      <div className="settingsDone">
        <button className="btn primary full" onClick={() => open("")}>
          Done
        </button>
      </div>
    </>
  );
}
