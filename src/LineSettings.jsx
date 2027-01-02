import React, { useId } from "react";
import { ChevronDown, RotateCcw, PenLine } from "lucide-react";
import "./lineSettings.css";

export const lineDefaults = {
  cellWidth: 1.4,
  cellStyle: "Solid",
  cellColor: "#9daec5",
  bondWidth: 0.21,
  bondStyle: "Cylinder",
  bondColor: "#a4b2ce",
  bondSplit: false,
  grid: false,
};

const lineTypes = {
  cell: {
    title: "Unit cell",
    label: "Cell line",
    visible: "cell",
    extra: "grid",
    extraLabel: "Internal cell edges",
    styles: ["Solid", "Dashed", "Dotted"],
    widthLabel: "Cell line width",
    min: 0.5,
    max: 5,
    step: 0.1,
    unit: "px",
  },
  bond: {
    title: "Bond lines",
    label: "Bond line",
    visible: "bonds",
    extra: "bondSplit",
    extraLabel: "Color bonds by atom",
    styles: ["Cylinder", "Bicolor cylinder", "Line", "Dashed", "Dotted"],
    widthLabel: "Bond diameter",
    min: 0.03,
    max: 0.5,
    step: 0.01,
    unit: "Å",
  },
};

function Preview({ type, style, width, color, split, colors }) {
  const id = useId();
  const sample = Object.values(colors || {});
  const left = sample[0] || "var(--lo)";
  const right = sample[1] || sample[0] || "var(--hi)";
  // The preview illustrates proportions. Bond diameter in the viewer also
  // depends on the structure scale and camera zoom.
  const stroke = type === "cell" ? width * 1.6 : width * 26;
  const dash =
    style === "Dotted"
      ? "0.01 " + (stroke + 3)
      : style === "Dashed"
        ? "10 5"
        : undefined;
  return (
    <svg className="strokeSample" viewBox="0 0 88 22" aria-hidden="true">
      <defs>
        {split && (
          <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="4" x2="84">
            <stop offset="50%" stopColor={left} />
            <stop offset="50%" stopColor={right} />
          </linearGradient>
        )}
        {style === "Cylinder" && (
          <linearGradient
            id={id + "-shade"}
            gradientUnits="userSpaceOnUse"
            x1="0"
            x2="0"
            y1={11 - stroke / 2}
            y2={11 + stroke / 2}
          >
            <stop offset="0%" stopOpacity=".3" />
            <stop offset="27%" stopColor="white" stopOpacity=".55" />
            <stop offset="54%" stopOpacity="0" />
            <stop offset="100%" stopOpacity=".5" />
          </linearGradient>
        )}
      </defs>
      <path
        d="M6 11H82"
        fill="none"
        stroke={split ? "url(#" + id + ")" : color}
        strokeWidth={stroke}
        strokeDasharray={dash}
        strokeLinecap={style === "Dotted" ? "round" : "butt"}
      />
      {style === "Cylinder" && (
        <path
          d="M6 11H82"
          stroke={"url(#" + id + "-shade)"}
          strokeWidth={stroke}
        />
      )}
    </svg>
  );
}

function LineGroup({ type, p, update, colors }) {
  const {
    title,
    label,
    visible,
    extra,
    extraLabel,
    styles,
    widthLabel,
    min,
    max,
    step,
    unit,
  } = lineTypes[type];
  const style = p[type + "Style"];
  const color = p[type + "Color"];
  const width = p[type + "Width"];
  const bond = type === "bond";
  // Both the VESTA-style preset and the atom-color checkbox drive the
  // same rendering state, including exported figures.
  const preset =
    bond && style === "Cylinder" && p.bondSplit ? "Bicolor cylinder" : style;
  const selectStyle = (next) => {
    if (bond && (next === "Bicolor cylinder" || next === "Cylinder"))
      update({ bondStyle: "Cylinder", bondSplit: next === "Bicolor cylinder" });
    else update({ [type + "Style"]: next });
  };
  const value = width.toFixed(bond ? 2 : 1) + " " + unit;
  return (
    <div role="group" aria-label={title} className="strokeGroup">
      <label className="strokeToggle">
        <input
          type="checkbox"
          aria-label={"Show " + type + " lines"}
          checked={p[visible]}
          onChange={(e) => update({ [visible]: e.target.checked })}
        />
        {title}
      </label>
      <Preview
        type={type}
        style={style}
        width={width}
        color={color}
        split={bond && p.bondSplit}
        colors={colors}
      />
      <label className="strokeExtra">
        <input
          type="checkbox"
          checked={p[extra]}
          onChange={(e) => update({ [extra]: e.target.checked })}
        />
        {extraLabel}
      </label>
      <div className="strokeFields">
        <label className="select">
          <select
            aria-label={label + " style"}
            value={preset}
            onChange={(e) => selectStyle(e.target.value)}
          >
            {styles.map((name) => (
              <option key={name} value={name}>
                {name === "Cylinder" ? "Unicolor cylinder" : name}
              </option>
            ))}
          </select>
          <ChevronDown size={15} aria-hidden="true" />
        </label>
        <label
          className="strokeRange"
          title={
            bond
              ? "Bond diameter in ångströms"
              : "Line width at a 450 px short side, scaled with image resolution"
          }
        >
          <span>{bond ? "Diameter" : "Width"}</span>
          <span className="strokeValue">{value}</span>
          <input
            type="range"
            aria-label={widthLabel}
            aria-valuetext={bond ? value : value + " at a 450 px short side"}
            value={width}
            min={min}
            max={max}
            step={step}
            style={{ "--pct": ((width - min) / (max - min)) * 100 + "%" }}
            onChange={(e) =>
              update({ [type + "Width"]: Number(e.target.value) })
            }
          />
        </label>
        <label
          className="strokeColor"
          title={
            bond && p.bondSplit
              ? "Pick a single color to replace atom colors"
              : label + " color"
          }
        >
          <input
            type="color"
            aria-label={label + " color"}
            value={color}
            onChange={(e) =>
              update({
                [type + "Color"]: e.target.value,
                ...(bond && { bondSplit: false }),
              })
            }
          />
          {bond && p.bondSplit ? "Set color" : color.toUpperCase()}
        </label>
      </div>
    </div>
  );
}

export default function LineSettings({ p, change, colors }) {
  const update = (patch) => change((prev) => ({ ...prev, ...patch }));
  return (
    <section className="settingsGroup lineSettings" aria-label="Line styles">
      <div className="settingsHead">
        <h3>
          <PenLine />
          Line styles
        </h3>
        <button
          type="button"
          aria-label="Reset line styles"
          onClick={() => update(lineDefaults)}
        >
          <RotateCcw size={15} /> Reset styles
        </button>
      </div>
      <LineGroup type="cell" p={p} update={update} />
      <LineGroup type="bond" p={p} update={update} colors={colors} />
      {p.style !== "Ball and stick" && (
        <p role="alert">
          Bonds are hidden in {p.style} view.{" "}
          <button
            type="button"
            className="inline"
            onClick={() => update({ style: "Ball and stick" })}
          >
            Use Ball and stick
          </button>
        </p>
      )}
    </section>
  );
}
