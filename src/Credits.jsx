import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUp,
  ArrowUpRight,
  BrainCircuit,
  Check,
  CodeXml,
  Copy,
  Database,
  Mail,
  Palette,
  Search,
  Terminal,
  X,
} from "lucide-react";
import { repo } from "./catalog.js";
import { themes } from "./Chart.jsx";
import { palette } from "./crystal.js";
import { paletteNames, paletteColors } from "./crystalPalette.js";
import { sections } from "./creditsData.js";
import "./credits.css";

const topics = {
  data: [Database, "Phonon data"],
  models: [BrainCircuit, "ML potentials"],
  python: [Terminal, "Python tools"],
  web: [CodeXml, "Web libraries"],
  design: [Palette, "Design & colors"],
  contact: [Mail, "Contact"],
};
const contact = {
  id: "contact",
  title: "Contact",
};
const groups = [...sections, contact];

function ReferenceLink({ url, label }) {
  return (
    <a href={url} target="_blank" rel="noopener noreferrer">
      {label} <ArrowUpRight size={14} aria-hidden="true" />
    </a>
  );
}

function Citation({ name, text, links }) {
  const [status, setStatus] = useState("");
  const field = useRef(null);
  const doi = "https://doi.org/";
  const urls = links
    .map(({ url }) => url)
    .filter(
      (url) =>
        url.startsWith(doi) &&
        !text.toLowerCase().includes(url.slice(doi.length).toLowerCase()),
    );
  const reference = [text, ...new Set(urls)].join(" ");
  useEffect(() => {
    if (status !== "Copied") return;
    const timer = setTimeout(() => setStatus(""), 2200);
    return () => clearTimeout(timer);
  }, [status]);
  useEffect(() => {
    if (status === "manual") {
      field.current.focus();
      field.current.select();
    }
  }, [status]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(reference);
      setStatus("Copied");
    } catch {
      setStatus("manual");
      field.current?.select();
    }
  }
  return (
    <div className="creditCitation">
      {status === "manual" ? (
        <textarea
          ref={field}
          aria-label={"Citation for " + name}
          readOnly
          rows={3}
          value={reference}
        />
      ) : (
        <p>{text}</p>
      )}
      <button
        type="button"
        onClick={copy}
        title="Copy citation"
        aria-label={"Copy citation for " + name}
      >
        {status === "Copied" ? <Check /> : <Copy />}
      </button>
      <span role="status">
        {status === "manual"
          ? "Use your device’s Copy command for the selected citation."
          : status}
      </span>
    </div>
  );
}

function PlotSwatches() {
  return (
    <ul className="creditSwatches" aria-label="Dispersion plot color pairs">
      {Object.entries(themes).map(([name, [bg, , , first, second]]) => (
        <li key={name}>
          <svg
            viewBox="0 0 52 26"
            role="img"
            aria-label={first + " and " + second}
            style={{ background: bg }}
          >
            <path d="M6 8H46" stroke={first} strokeWidth={3} />
            <path
              d="M6 18H46"
              stroke={second}
              strokeWidth={3}
              strokeDasharray={name === "Monochrome" ? "6 3" : undefined}
            />
          </svg>
          {name}
        </li>
      ))}
    </ul>
  );
}

function ElementSwatches() {
  const symbols = ["Ba", "Ti", "O"];
  return (
    <>
      <p className="creditSampleLabel">
        Element colors for Ba, Ti and O, from left to right
      </p>
      <ul className="creditSwatches" aria-label="Crystal color palettes">
        {paletteNames.map((name) => {
          const colors = paletteColors(name, symbols);
          return (
            <li key={name}>
              <svg
                viewBox="0 0 52 26"
                role="img"
                aria-label={symbols
                  .map((el, i) => el + " " + (colors[el] || palette[i]))
                  .join(", ")}
              >
                {symbols.map((el, i) => (
                  <circle
                    key={el}
                    cx={10 + i * 16}
                    cy="13"
                    r="6.7"
                    fill={colors[el] || palette[i]}
                  />
                ))}
              </svg>
              {name}
            </li>
          );
        })}
      </ul>
    </>
  );
}
function Entry({ item }) {
  const { name, method, description, citation, license, links } = item;
  return (
    <article className="creditEntry">
      <div className="creditName">
        <h3>{name}</h3>
        {method && (
          <span className={"methodTag " + method.toLowerCase()}>{method}</span>
        )}
        {license && <span className="creditLicense">{license}</span>}
      </div>
      <div className="creditBody">
        <p>{description}</p>
        {item.swatches === "plots" && <PlotSwatches />}
        {item.swatches === "elements" && <ElementSwatches />}
        {citation && <Citation name={name} text={citation} links={links} />}
        <div className="creditLinks">
          {links.map((link) => (
            <ReferenceLink key={link.label + link.url} {...link} />
          ))}
        </div>
      </div>
    </article>
  );
}

function Contact() {
  return (
    <div className="creditContact">
      <address>
        <strong>Tang Materials Modeling Group</strong>
        <span>Beijing Institute of Technology</span>
        <a href="mailto:gtang@bit.edu.cn">
          <Mail size={16} aria-hidden="true" />
          gtang@bit.edu.cn
        </a>
      </address>
      <div className="creditLinks">
        <ReferenceLink
          url="https://tmm-group.github.io/"
          label="TMM Group website"
        />
        <ReferenceLink url={repo} label="Phonon Studio on GitHub" />
        <ReferenceLink
          url="https://github.com/TMM-Group/Ferroelectric-Atlas"
          label="Ferroelectric Atlas on GitHub"
        />
      </div>
    </div>
  );
}

function matches(entry, tokens) {
  const haystack = [
    entry.name,
    entry.method,
    entry.description,
    entry.citation,
    entry.license,
    ...entry.links.flatMap(({ label, url }) => [label, url]),
  ]
    .join(" ")
    .toLowerCase();
  return tokens.every((token) => haystack.includes(token));
}

function jumpToHash(focus = true) {
  const id = window.location.hash.slice(1);
  if (id === "sources") {
    window.scrollTo(0, 0);
    if (focus)
      document.getElementById("sources-title")?.focus({ preventScroll: true });
  } else if (groups.some((group) => id === "sources-" + group.id)) {
    const node = document.getElementById(id);
    node?.scrollIntoView({ block: "start" });
    if (focus) node?.focus({ preventScroll: true });
  }
}

export default function Credits() {
  const [query, setQuery] = useState("");
  const search = useRef(null);
  const [active, setActive] = useState("data");
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const results = sections
    .map((section) => ({
      ...section,
      entries: terms.length
        ? section.entries.filter((item) => matches(item, terms))
        : section.entries,
    }))
    .filter((section) => section.entries.length);
  const count = results.reduce(
    (sum, section) => sum + section.entries.length,
    0,
  );

  useEffect(() => {
    function navigate() {
      setQuery("");
      requestAnimationFrame(jumpToHash);
    }
    const frame = requestAnimationFrame(() => jumpToHash(false));
    window.addEventListener("hashchange", navigate);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", navigate);
    };
  }, []);
  useEffect(() => {
    const headings = Array.from(document.querySelectorAll(".creditHeading"));
    function update() {
      const atEnd =
        Math.ceil(window.scrollY + window.innerHeight) >=
        document.documentElement.scrollHeight;
      const heading =
        atEnd && window.scrollY > 0
          ? headings.at(-1)
          : headings
              .filter((node) => node.getBoundingClientRect().top <= 120)
              .at(-1) || headings[0];
      if (heading) setActive(heading.id.slice("sources-".length));
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [query]);

  return (
    <main className="creditsPage" id="sources">
      <div className="creditsHead">
        <div>
          <h1 id="sources-title" tabIndex={-1}>
            Sources &amp; Credits
          </h1>
          <p>
            Find original files, copy citations and check reuse terms for your
            figures and calculations.
          </p>
        </div>
        <div className="creditSearch" role="search">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            ref={search}
            aria-label="Search sources and credits"
            placeholder="Search by source, author or DOI"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                search.current.focus();
                setQuery("");
              }}
            >
              <X />
            </button>
          )}
        </div>
      </div>
      <div className="creditLayout">
        <div className="creditRail">
          <nav aria-label="Sources and credits sections">
            {groups.map(({ id, entries }) => {
              const [Icon, title] = topics[id];
              const href = "#sources-" + id;
              return (
                <a
                  key={id}
                  href={href}
                  aria-current={active === id ? "location" : undefined}
                  onClick={() => {
                    if (window.location.hash === href) {
                      setQuery("");
                      requestAnimationFrame(jumpToHash);
                    }
                  }}
                >
                  <Icon size={17} aria-hidden="true" />
                  {title}
                  {entries && <span>{entries.length}</span>}
                </a>
              );
            })}
          </nav>
          <div className="creditReuse">
            <h3>Licenses</h3>
            <p>
              Phonon Studio code is available under the{" "}
              <a
                href={repo + "/blob/main/LICENSE"}
                target="_blank"
                rel="noopener noreferrer"
              >
                BSD 3-Clause license
              </a>
              . Data, libraries and model weights have separate terms.
            </p>
            <div className="creditLinks">
              <ReferenceLink
                url={repo + "/blob/main/DATA.md"}
                label="Data & citation guide"
              />
              <a href="#visualizer">
                <ArrowLeft size={14} /> Back to visualizer
              </a>
            </div>
          </div>
        </div>
        <div className="creditContent">
          <div role="status" className="creditMatches">
            {terms.length > 0 &&
              (count
                ? count +
                  (count === 1 ? " matching source" : " matching sources")
                : "No matching sources. Try a different name, method or DOI.")}
          </div>
          {[...results, contact].map(({ id, title, intro, entries }) => (
            <section
              key={id}
              className={"creditSection credit-" + id}
              aria-labelledby={"sources-" + id}
            >
              <div className="creditHeadingRow">
                <h2
                  id={"sources-" + id}
                  className="creditHeading"
                  tabIndex={-1}
                >
                  {title}
                </h2>
                <a href="#sources" aria-label="Back to top" title="Back to top">
                  <ArrowUp size={16} />
                </a>
              </div>
              {intro && <p className="creditIntro">{intro}</p>}
              {entries ? (
                <div className="creditEntries">
                  {entries.map((entry) => (
                    <Entry key={entry.name} item={entry} />
                  ))}
                </div>
              ) : (
                <Contact />
              )}
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
