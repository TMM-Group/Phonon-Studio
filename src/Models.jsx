import React, { useState } from "react";
import { Check, Copy, Cpu, ArrowRight, ExternalLink } from "lucide-react";
import { repo } from "./catalog.js";
import { models, structures } from "./potentials.js";

export default function Models({ load, open, previous, Select, Range }) {
  const [local, setLocal] = useState(false);
  const [key, setKey] = useState(previous?.model || "chgnet");
  const [crystal, setCrystal] = useState(
    previous?.model ? previous.formula : "BaTiO3",
  );
  const [strain, setStrain] = useState(previous?.strain ?? 0);
  const [copied, setCopied] = useState(false);
  const [kind, setKind] = useState("POSCAR");
  const model = models[key];
  const available = Object.keys(models).filter(
    (k) => local || models[k].examples,
  );
  const list = Object.keys(structures).filter((name) =>
    model.examples?.includes(name),
  );
  const setModel = (k) => {
    setKey(k);
    if (models[k].examples && !models[k].examples.includes(crystal))
      setCrystal(models[k].examples[0]);
    setCopied(false);
  };
  const command =
    "python scripts/predict.py " +
    kind +
    " --model " +
    key +
    (model.weights ? " --weights " + model.weights : "") +
    " --repeat 3";
  const [phase, lattice] = structures[crystal];
  return (
    <>
      <div className="segments">
        <button
          aria-pressed={!local}
          onClick={() => {
            setLocal(false);
            if (!model.examples) setModel("chgnet");
          }}
        >
          Crystal examples
        </button>
        <button aria-pressed={local} onClick={() => setLocal(true)}>
          My structure
        </button>
      </div>
      <div className="field">
        Potential
        <Select
          label="Potential"
          value={model.name}
          options={available.map((k) => models[k].name)}
          set={(v) => setModel(available.find((k) => models[k].name === v))}
        />
      </div>
      {local ? (
        <>
          <div className="field">
            Input file
            <Select
              label="Input file"
              value={kind}
              set={(v) => {
                setKind(v);
                setCopied(false);
              }}
              options={["POSCAR", "structure.cif"]}
            />
          </div>
          <p>
            Run {model.name} locally on a relaxed, periodic crystal.{" "}
            {model.local}
          </p>
          <div className="command">
            <pre>{command}</pre>
            <button
              className="icon"
              aria-label="Copy command"
              title={copied ? "Copied" : "Copy command"}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(command);
                  setCopied(true);
                } catch {
                  window
                    .getSelection()
                    .selectAllChildren(document.querySelector(".command pre"));
                }
              }}
            >
              {copied ? <Check /> : <Copy />}
            </button>
          </div>
          <div className="between">
            <a
              className="inline"
              target="_blank"
              rel="noreferrer"
              href={repo + "#predict-from-a-structure"}
            >
              Setup guide <ExternalLink size={13} />
            </a>
            <a
              className="inline"
              target="_blank"
              rel="noreferrer"
              href={model.url}
            >
              Model documentation <ExternalLink size={13} />
            </a>
          </div>
          <button
            className="btn primary full"
            onClick={() => open("Import data")}
          >
            Import band.yaml <ArrowRight />
          </button>
        </>
      ) : (
        <>
          <div className="field">
            Crystal{" "}
            <Select
              label="Crystal"
              options={list}
              value={crystal}
              set={setCrystal}
            />
          </div>
          <div className="phase">
            <span>{phase}</span> <span>{lattice} Å</span>
          </div>
          <div className="field">
            Isotropic strain
            <b>
              {strain > 0 ? "+" : ""}
              {strain}%
            </b>
          </div>
          <Range
            label="Strain"
            min={-3}
            max={3}
            step={1}
            value={strain}
            set={setStrain}
          />
          <div className="between strainlabels">
            {[-3, -2, -1, 0, 1, 2, 3].map((x) => (
              <button
                key={x}
                aria-label={"Strain " + x + "%"}
                onClick={() => setStrain(x)}
              >
                {x > 0 ? "+" : ""}
                {x}%
              </button>
            ))}
          </div>
          <button
            className="primary btn full"
            onClick={() =>
              load({
                formula: crystal,
                source: "ML",
                model: key,
                strain,
                url: "data/models/" + key + "-" + crystal + ".json.gz",
                title:
                  model.name +
                  " · " +
                  phase +
                  " · " +
                  (strain > 0 ? "+" : "") +
                  strain +
                  "% strain",
              })
            }
          >
            <Cpu />
            Predict and visualize
          </button>
          <p className="explain">
            The browser solves modes from precomputed {model.name} force
            constants at seven strains. Fixed coordinates, 3 × 3 × 3 supercells,
            no LO–TO correction. Check soft modes against converged
            calculations.
          </p>
          <button className="inline" onClick={() => setLocal(true)}>
            Use a CIF or POSCAR with a local potential
          </button>
        </>
      )}
    </>
  );
}
