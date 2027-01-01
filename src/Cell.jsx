import React, { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { symbol, parameters, conciseCell, crystalSystem } from "./symmetry.js";

const measured = new WeakMap();
export function useSymmetry(m) {
  const [result, set] = useState(null);
  useEffect(() => {
    if (!m?.lattice || !m.types.length || m.types.length > 2048) return;
    if (measured.has(m)) return;
    let worker, timer;
    const finish = (data) => {
      clearTimeout(timer);
      worker?.terminate();
      if (data) measured.set(m, data);
      set({ lattice: m.lattice, data });
    };
    try {
      worker = new Worker(new URL("./symmetry.worker.js", import.meta.url), {
        type: "module",
      });
      worker.onmessage = ({ data }) => finish(data);
      worker.onerror = () => finish(null);
      timer = setTimeout(() => finish(null), 12000);
      worker.postMessage({ lattice: m.lattice, pos: m.pos, types: m.types });
    } catch {
      finish(null);
    }
    return () => {
      clearTimeout(timer);
      worker?.terminate();
    };
  }, [m]);
  if (!m?.types.length || m.types.length > 2048) return null;
  return (
    measured.get(m) ?? (result?.lattice === m.lattice ? result.data : undefined)
  );
}
export function Group({ number }) {
  if (!number) return <>—</>;
  return (
    <>
      {symbol(number)} <span className="gnum">({number})</span>
    </>
  );
}
export function CellLine({ m, result, open, catalog, conventional }) {
  const differs = catalog?.number && result && result.number !== catalog.number;
  const val = parameters(m.lattice);
  return (
    <button
      className="cellLine"
      aria-label="Structure details"
      onClick={() => open("Structure details")}
      title="Inspect space group and cell parameters"
    >
      <span className="cellGroups">
        <span className="sglabel">
          {result ? (
            <>
              {differs ? "Detected " : ""}
              <Group number={result.number} />
            </>
          ) : result === undefined ? (
            "Analyzing…"
          ) : (
            "Input cell"
          )}
        </span>
        {differs && (
          <span className="reportedGroup">
            {catalog.reference ? "Reference" : "Catalog"}{" "}
            <Group number={catalog.number} />
          </span>
        )}
      </span>
      <span className="brief">
        <span>
          <span className="basisLabel">
            {conventional ? "Conventional" : "Input"} ·{" "}
          </span>
          {conciseCell(val)}
        </span>
        <span className="cellAngles">
          {val.angles
            .map((v, i) => "αβγ"[i] + " " + Number(v.toFixed(3)) + "°")
            .join(" · ")}
        </span>
      </span>
      <ChevronRight size={15} />
    </button>
  );
}
function Metrics({ cell, sites, title }) {
  return (
    <section className="metrics">
      <h3>
        {title}{" "}
        <small>
          {sites} {sites === 1 ? "site" : "sites"}
        </small>
      </h3>
      <dl>
        {[...cell.lengths, ...cell.angles].map((v, i) => (
          <div key={i}>
            <dt>{"abcαβγ"[i]}</dt>
            <dd>
              {v.toFixed(i < 3 ? 4 : 3)}
              {i < 3 ? " Å" : "°"}
            </dd>
          </div>
        ))}
      </dl>
      <div className="volume">
        Volume <b>{cell.volume.toFixed(3)} Å³</b>
      </div>
    </section>
  );
}
export function CellDetails({ m, s, result, conventional }) {
  return (
    <div className="details">
      <div className="between">
        <b>Space group</b>
        <strong>
          {result ? (
            <Group number={result.number} />
          ) : result === undefined ? (
            "Analyzing…"
          ) : (
            "Undetermined"
          )}
        </strong>
      </div>
      {result && (
        <p>
          {crystalSystem(result.number)} · {result.pearson} · Moyo symmetry
          tolerance {Number(result.precision.toPrecision(3))} Å
        </p>
      )}
      {s.catalogGroup && (
        <div className="listed">
          {s.catalogGroup.reference ? "Reference" : "Catalog"} ·{" "}
          {s.catalogGroup.kind}{" "}
          <span>
            <Group number={s.catalogGroup.number} />
          </span>
        </div>
      )}
      {s.catalogGroup && result && s.catalogGroup.number !== result.number && (
        <p className="noticeText">
          The detected and catalog space groups differ. Check the symmetry
          tolerance, phase and relaxation settings before assigning a phase.
        </p>
      )}
      {result && (
        <Metrics
          title="Conventional cell"
          cell={
            result.display
              ? parameters(result.display.lattice)
              : result.conventional
          }
          sites={result.sites}
        />
      )}
      <Metrics
        title="Input cell"
        cell={parameters(m.lattice)}
        sites={m.types.length}
      />
      <p className="explain">
        {result
          ? (conventional
              ? "The viewer uses conventional axes and the original interatomic distances."
              : "The viewer uses the input cell.") +
            (result.display
              ? " Both sets of parameters preserve the supplied geometry."
              : " The conventional parameters are symmetry-standardized.")
          : m.types.length > 2048
            ? "Symmetry analysis is skipped above 2,048 input sites."
            : "Showing the supplied lattice."}{" "}
        Display repeats and animated displacements do not change these values.
      </p>
    </div>
  );
}
