import React, { useEffect, useRef, useState } from "react";
import { Cpu, X } from "lucide-react";
import { modelUrl, maxBrowserAtoms, modelBytes } from "./nepScan.js";

export default function LiveEnergy({
  m,
  q,
  u,
  fields,
  atoms,
  disabled,
  done,
  lock,
}) {
  const [status, report] = useState(""),
    [failure, fail] = useState("");
  const job = useRef(null),
    picker = useRef(null);
  useEffect(
    () => () => {
      job.current?.terminate();
    },
    [],
  );
  function stop() {
    job.current?.terminate();
    job.current = null;
    report("");
    lock(false);
  }
  function run(file = null) {
    if (job.current || disabled || !u) return;
    fail("");
    try {
      const worker = new Worker(new URL("./nep.worker.js", import.meta.url), {
        type: "module",
      });
      job.current = worker;
      lock(true);
      report(file ? "Checking weights…" : "Loading NEP89…");
      worker.onmessage = ({ data }) => {
        if (job.current !== worker) return;
        if (data.progress) {
          report(data.progress);
          return;
        }
        stop();
        if (data.error) fail(data.error);
        else done(data.rows);
      };
      worker.onerror = () => {
        if (job.current === worker) {
          stop();
          fail(
            "The energy worker stopped. Try a smaller supercell or use the Python script.",
          );
        }
      };
      worker.postMessage({
        file,
        m: {
          lattice: m.lattice,
          types: m.types,
          pos: m.pos,
          vectors: m.vectors,
          pathOnly: m.pathOnly,
        },
        q,
        vector: u,
        ...fields,
      });
    } catch (e) {
      stop();
      fail(e.message);
    }
  }
  if (atoms > maxBrowserAtoms)
    return (
      <p>
        NEP89 runs in your browser for up to {maxBrowserAtoms} atoms. For this
        supercell, use the Python script below and load the energy CSV.
      </p>
    );
  return (
    <>
      <div className="fzLive">
        {status ? (
          <button className="btn outline" onClick={stop}>
            <X />
            Cancel scan
          </button>
        ) : (
          <button
            className="btn outline"
            disabled={disabled || !u}
            onClick={() => run()}
          >
            <Cpu />
            Run NEP89
          </button>
        )}
        {status ? (
          <span role="status">{status}</span>
        ) : (
          <span>
            On this device ·{" "}
            <a href={modelUrl} target="_blank" rel="noreferrer">
              GPUMD v4.9
            </a>{" "}
            ({(modelBytes / 1e6).toFixed(1)} MB) or{" "}
            <button
              className="inline"
              disabled={disabled || !u}
              onClick={() => picker.current.click()}
            >
              use local weights
            </button>
          </span>
        )}
        <input
          hidden
          type="file"
          aria-label="NEP89 weights"
          accept=".txt,text/plain"
          ref={picker}
          onChange={(e) => {
            const f = e.target.files[0];
            e.target.value = "";
            if (f) run(f);
          }}
        />
      </div>
      {failure && (
        <p className="fzWarning" role="alert">
          {failure}
        </p>
      )}
    </>
  );
}
