import { Group } from "./Cell.jsx";
import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, ExternalLink, Upload } from "lucide-react";
import {
  by,
  pxUrl,
  record,
  sources,
  subscript,
  variant,
  unreliablePath,
} from "./catalog";
import { decode, CM } from "./data";

function DOS({ item }) {
  const [a, step, y] = item;
  const [at, setAt] = useState(null);
  const x = (i) => 45 + (522 * i) / (y.length - 1),
    peak = Math.max(...y) || 1;
  const f = (i) => (a + i * step) / CM;
  const path = y
    .map(
      (v, i) => (i === 0 ? "M" : "L") + x(i) + " " + (158 - (130 * v) / peak),
    )
    .join(" ");
  return (
    <div className="dosplot">
      <svg
        viewBox="0 0 600 207"
        aria-label="Phonon density of states in arbitrary units"
        role="img"
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const i = Math.round(
            ((((e.clientX - r.left) / r.width) * 600 - 45) / 522) *
              (y.length - 1),
          );
          setAt(i >= 0 && i < y.length ? i : null);
        }}
        onPointerLeave={() => setAt(null)}
      >
        {[28, 93, 158].map((v) => (
          <path key={v} d={"M45 " + v + "H567"} stroke="var(--grid)" />
        ))}
        <path d={path + "L567 158H45Z"} fill="var(--lo)" opacity=".14" />
        <path d={path} fill="none" stroke="var(--lo)" strokeWidth="2" />
        <g fontSize="12" fill="var(--sub)" textAnchor="middle">
          {Array.from({ length: 6 }, (_, t) => (t / 5) * (y.length - 1)).map(
            (i) => (
              <text key={i} x={x(i)} y={176}>
                {f(i).toFixed(1)}
              </text>
            ),
          )}
          <text transform="translate(17 93) rotate(-90)">DOS (a.u.)</text>
          <text x="306" y="200">
            Frequency (THz)
          </text>
        </g>
        {at !== null && (
          <>
            <path
              d={"M" + x(at) + " 28V158"}
              stroke="var(--pick)"
              strokeDasharray="4 3"
            />
            <text x={45} y={17} fontSize="13" fill="var(--text)">
              {f(at).toFixed(3)} THz · {y[at].toPrecision(4)} a.u.
            </text>
          </>
        )}
      </svg>
    </div>
  );
}
// DOS summaries are served by Studio. An external request for revised modes
// must never clear, delay or refetch the local chart.
export function DensityOfStates({ id, archiveId, formula }) {
  const [dos, setDos] = useState(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    let active = true;
    setDos(null);
    fetch("data/dos/" + (parseInt(id, 10) % 32) + ".json.gz", {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw Error();
        const item = JSON.parse(
          decode(new Uint8Array(await response.arrayBuffer())),
        )[id];
        if (
          !Number.isFinite(item?.[0]) ||
          !(item[1] > 0) ||
          !Array.isArray(item[2]) ||
          item[2].length < 2 ||
          !item[2].every(Number.isFinite)
        )
          throw Error();
        if (active) setDos(item);
      })
      .catch(() => {
        if (active) setDos(false);
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [id, retry]);

  return (
    <section className="pxdos">
      <h3>
        {formula ? subscript(formula) : "Phonon density of states"}{" "}
        <small>Archive · mp-{archiveId}</small>
      </h3>
      {dos ? (
        <DOS item={dos} />
      ) : dos === false ? (
        <p role="status">
          The DOS file could not be loaded.{" "}
          <button className="inline" onClick={() => setRetry((n) => n + 1)}>
            Retry DOS
          </button>
        </p>
      ) : (
        <p role="status">Loading density of states…</p>
      )}
      <p className="explain">
        <a
          href="https://huggingface.co/datasets/phonix-db/phonix-summary"
          target="_blank"
          rel="noreferrer"
        >
          Phonix v2026.03.28
        </a>{" "}
        · Ohnishi et al. ·{" "}
        <a href={by} target="_blank" rel="noreferrer">
          CC BY 4.0
        </a>{" "}
        · Frequency converted to THz. This archive predates the Born charge
        correction.
      </p>
    </section>
  );
}

export default function Phonix({ row, close, load, alternates, group }) {
  const [id, f, , , , , info] = row,
    [, old, sg] = info;
  const [attempt, check] = useState(0);
  const [status, setStatus] = useState("idle");
  const input = useRef(null);
  const page = pxUrl(id);
  const root = page
    .replace("/data_", "/files/data_")
    .replace(/\.html$/, "/harmonic/");
  useEffect(() => {
    if (!attempt || row.archive) return;
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    setStatus("checking");
    async function open() {
      try {
        const response = await fetch(root + encodeURIComponent(f) + ".json", {
          signal: controller.signal,
          credentials: "omit",
          referrerPolicy: "no-referrer",
        });
        if (!response.ok) throw Error();
        const file = await response.blob();
        const data = JSON.parse(
          decode(new Uint8Array(await file.arrayBuffer())),
        );
        if (!data.qpoints || !data.vectors || !data.eigenvalues) throw Error();
        if (!active) return;
        load({
          ...record(row),
          title: "Phonix · " + variant(id),
          spaceGroup: sg,
          file: new File([file], f + ".json"),
        });
      } catch {
        if (active) setStatus("failed");
      } finally {
        clearTimeout(timer);
      }
    }
    open();
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [id, attempt, !!row.archive]);
  return (
    <div className="pxdetail">
      <div className="between">
        <button className="back" onClick={close}>
          <ArrowLeft size={16} /> Results
        </button>
        <a className="inline" href={page} target="_blank" rel="noreferrer">
          Open Phonix <ExternalLink size={13} />
        </a>
      </div>
      <h3>
        {subscript(f)}{" "}
        <small>
          mp-{id.split("-")[0]} · {variant(id)}
        </small>
      </h3>
      {group?.number && (
        <p>
          Space group <Group number={group.number} /> · {group.kind}
          {group.reference ? " (reference only)" : ""}
        </p>
      )}
      {group?.options && (
        <p>
          Archive variants ·{" "}
          {group.options.map((n) => (
            <span key={n}>
              {" "}
              <Group number={n} />{" "}
            </span>
          ))}
        </p>
      )}
      {unreliablePath(sg || (!group?.reference && group?.number)) && (
        <p className="noticeText">
          Check path labels. Phonix flags this space group in its revised
          release.
        </p>
      )}
      {row.archive ? (
        <button className="btn primary" onClick={() => load(row.archive)}>
          View dispersion
        </button>
      ) : (
        <p className="explain">
          {old ? "DOS only · " : ""}No verified dispersion is indexed for this
          record yet.
        </p>
      )}
      {old && <DensityOfStates id={id} archiveId={old} />}
      {!row.archive && (
        <>
          <div className="pxactions">
            <button
              className="btn outline"
              disabled={status === "checking"}
              onClick={() => check((i) => i + 1)}
            >
              {status === "checking"
                ? "Checking Phonix…"
                : "Check revised modes"}
            </button>
            <button
              className="btn primary"
              onClick={() => input.current.click()}
            >
              <Upload /> Import modes
            </button>
            <input
              ref={input}
              type="file"
              hidden
              accept=".json,.gz"
              onChange={(e) => {
                const file = e.target.files[0];
                if (file) load({ file, title: file.name, source: "file" });
              }}
            />
          </div>
          {status === "failed" && (
            <p className="pxfeedback" role="status">
              Phonix did not return the revised modes. Try again later or import
              a local phonon JSON file.
            </p>
          )}
        </>
      )}
      {!!alternates.length && (
        <div className="pxalternates">
          <h3>Other calculations for the same MP ID</h3>
          <p className="explain">
            Check the phase and path before comparing these independent
            calculations.
          </p>
          <div className="pxactions">
            {alternates.map((a) => (
              <button
                className="btn outline"
                key={a[2]}
                onClick={() => load(record(a))}
              >
                {sources[a[2]]} bands
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
