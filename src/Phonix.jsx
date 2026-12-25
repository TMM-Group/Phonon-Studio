import { Group } from "./Cell.jsx";
import React, { useEffect, useState } from "react";
import { ArrowLeft, ExternalLink, Upload } from "lucide-react";
import {
  px,
  pxUrl,
  record,
  sources,
  by,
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
          {[0, 10, 20, 30, 40, 50].map((i) => (
            <text key={i} x={x(i)} y={176}>
              {f(i).toFixed(1)}
            </text>
          ))}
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
export default function Phonix({ row, close, load, alternates, group }) {
  const [id, f, , , , , info] = row,
    [, old, sg] = info;
  const [dos, setDos] = useState(null),
    [miss, setMiss] = useState(false),
    [busy, setBusy] = useState(true),
    [failed, setFailed] = useState(false);
  const [embedded, setEmbedded] = useState(false);
  const page = pxUrl(id);
  const root = page
    .replace("/data_", "/files/data_")
    .replace(/\.html$/, "/harmonic/");
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    if (old)
      fetch("data/dos/" + (parseInt(id) % 32) + ".json.gz")
        .then(async (r) => {
          const rows = JSON.parse(
            decode(new Uint8Array(await r.arrayBuffer())),
          );
          if (active) setDos(rows[id]);
        })
        .catch(() => {});
    async function open() {
      try {
        const response = await fetch(root + encodeURIComponent(f) + ".json", {
          signal: controller.signal,
          credentials: "omit",
          referrerPolicy: "no-referrer",
        });
        if (!response.ok) throw Error();
        const file = await response.blob();
        if (!active) return;
        const data = JSON.parse(
          decode(new Uint8Array(await file.arrayBuffer())),
        );
        if (!data.qpoints || !data.vectors || !data.eigenvalues) throw Error();
        load({
          ...record(row),
          title: "Phonix · " + variant(id),
          spaceGroup: sg,
          file: new File([file], f + ".json"),
        });
      } catch {
        if (active) setFailed(true);
      } finally {
        clearTimeout(timer);
        if (active) setBusy(false);
      }
    }
    open();
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [id]);
  return (
    <div className="pxdetail">
      <button className="back" onClick={close}>
        <ArrowLeft size={16} />
        Results
      </button>
      <div className="between">
        <h3>
          {subscript(f)}{" "}
          <small>
            mp-{id.split("-")[0]} · {variant(id)}
          </small>
        </h3>
        <a className="inline" href={page} target="_blank" rel="noreferrer">
          Source <ExternalLink size={13} />
        </a>
      </div>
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
      {embedded ? (
        <iframe
          sandbox="allow-scripts allow-same-origin"
          referrerPolicy="no-referrer"
          title="Original Phonix mode viewer"
          src={page + "#crystal-structure-and-phonon-modes"}
        />
      ) : (
        <img
          className="pxplot"
          alt="Phonix harmonic dispersion and density of states"
          hidden={miss}
          src={root + "fig_bandos_pr.png"}
          onError={() => setMiss(true)}
          referrerPolicy="no-referrer"
        />
      )}
      <small role="status">
        {busy
          ? "Loading the revised Phonix dispersion…"
          : failed && miss
            ? "The publisher did not return the revised dispersion. Import the material archive or try the embedded viewer."
            : failed
              ? "Interactive data unavailable. Import the material archive for mode animation."
              : ""}
      </small>
      {dos && (
        <>
          <h3>
            Phonon density of states <small>Archive · mp-{old}</small>
          </h3>
          <DOS item={dos} />
          <small>
            Phonix v2026.03.28 · DOS only. This release predates the Born charge
            correction.
          </small>
        </>
      )}
      <div className="pxactions">
        <button className="btn outline" onClick={() => setEmbedded(!embedded)}>
          {embedded ? "Show figure" : "Embedded viewer"}
        </button>
        <label className="btn primary">
          {" "}
          <Upload /> Import modes
          <input
            type="file"
            hidden
            accept=".json,.gz"
            onChange={(e) => {
              const file = e.target.files[0];
              if (file) load({ file, title: file.name, source: "file" });
            }}
          />
        </label>
      </div>
      {!!alternates.length && (
        <>
          <h3>Other calculations for the same MP ID</h3>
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
        </>
      )}
      <p className="explain">
        M. Ohnishi et al. ·{" "}
        <a href={px} target="_blank" rel="noreferrer">
          Phonix v2026.03.28.1
        </a>{" "}
        {dos && (
          <>
            and{" "}
            <a href="https://huggingface.co/datasets/phonix-db/phonix-summary">
              archived DOS
            </a>
          </>
        )}{" "}
        · <a href={by}>CC BY 4.0</a>. Units converted for display.
      </p>
    </div>
  );
}
