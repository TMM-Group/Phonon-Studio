import React, { useEffect, useRef, useState } from "react";
import {
  Monitor,
  Moon,
  Sun,
  Sunset,
  Palette,
  Check,
  ChevronDown,
} from "lucide-react";

const options = {
  Dark: Moon,
  Light: Sun,
  Dusk: Sunset,
  Paper: Palette,
  System: Monitor,
};
const storageKey = "phonon-studio-appearance";
function initial() {
  try {
    const value = localStorage.getItem(storageKey);
    if (Object.hasOwn(options, value)) return value;
  } catch {}
  return "Dark";
}
export function useAppearance() {
  const [preference, choose] = useState(initial);
  const media = matchMedia("(prefers-color-scheme: light)");
  const [light, setLight] = useState(media.matches);
  const theme =
    preference === "System" ? (light ? "Light" : "Dark") : preference;
  React.useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content =
      getComputedStyle(root).getPropertyValue("--bg").trim();
    try {
      localStorage.setItem(storageKey, preference);
    } catch {}
  }, [preference, theme]);
  useEffect(() => {
    const update = (e) => setLight(e.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return { theme, preference, choose };
}

export function Appearance({ preference, choose }) {
  const [show, toggle] = useState(false);
  const container = useRef(),
    button = useRef();
  const Glyph = options[preference];
  useEffect(() => {
    if (!show) return;
    const outside = (e) => {
      if (!container.current?.contains(e.target)) toggle(false);
    };
    const key = (e) => {
      if (e.key === "Escape") {
        toggle(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", key);
    };
  }, [show]);
  return (
    <div ref={container} className="appearance">
      <button
        ref={button}
        aria-label="Appearance"
        aria-expanded={show}
        title={"Appearance · " + preference}
        onClick={() => toggle(!show)}
      >
        <Glyph />
        <span>{preference}</span>
        <ChevronDown className="caret" />
      </button>
      {show && (
        <div className="palettes" role="group" aria-label="Color theme">
          {Object.entries(options).map(([name, Icon]) => (
            <button
              key={name}
              aria-pressed={name === preference}
              onClick={() => {
                choose(name);
                toggle(false);
                button.current.focus();
              }}
            >
              <Icon />
              {name}
              <i className={"sample " + name} />
              {name === preference && <Check />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
