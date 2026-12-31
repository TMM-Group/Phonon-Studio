import { methods, readExpanded } from "./expandedCatalog.js";
import { decode } from "./data.js";
import { featured, sources, variant } from "./catalog.js";
import { archiveUrl, feed } from "./archive.js";
import { groupAt, symbol } from "./symmetry.js";

export const normalize = (s) =>
  s
    .trim()
    .toLowerCase()
    .replace(/[₀-₉]/g, (d) => String("₀₁₂₃₄₅₆₇₈₉".indexOf(d)));
const symbols = Array.from({ length: 231 }, (_, i) => normalize(symbol(i)));
const elements = new Set(
  "H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og".split(
    " ",
  ),
);
export const filters = [
  "With spectra",
  "All records",
  "Bands only",
  "Full modes",
  "Archive bands",
  "DOS only",
  "Metadata only",
  "Imaginary modes",
  "MP40 unstable label",
  "MP40 stable label",
  "Fixed volume",
  "Volume relaxed",
  "Multiple sources",
];

function valid(a, id) {
  return (
    Array.isArray(a) &&
    a.length === 5 &&
    /^\d+(?:-\d+)?$/.test(a[0]) &&
    a[0].split("-")[0] === id.split("-")[0] &&
    Number.isInteger(a[1]) &&
    a[1] > 0 &&
    a[1] <= 230 &&
    ["harm", "kappa"].includes(a[2]) &&
    Number.isFinite(a[3]) &&
    /^[0-9a-f]{16}$/.test(a[4])
  );
}
// Yield to clicks and animation between batches, including background index upgrades.
const yieldUI = () =>
  globalThis.scheduler?.yield?.() ??
  new Promise((resolve) => setTimeout(resolve, 0));
export async function buildCatalog(
  [index, ph, info, seed, symmetry],
  extra = {},
  expanded = [],
) {
  const groups = {
    ...symmetry,
    PX: { ...symmetry?.PX },
    MPH: {},
    MP40: {},
    nims: new Set(symmetry?.nims),
  };
  const rows = [],
    byId = new Map(),
    seen = new Set();
  let ready = 0;
  const add = (r) => {
    const [id, f, s, t, file] = r;
    if (seen.has(s + id)) return;
    seen.add(s + id);
    const base = id.split("-")[0];
    const row = [...r];
    if (s === "PX") {
      const meta = info[id];
      const entry = seed[id];
      const local = !!entry && entry[5] !== "remote";
      const archive = local ? entry : extra[id] || entry?.slice(0, 5);
      const hasBands = valid(archive, id);
      if (hasBands) {
        groups.PX[id] = archive[1];
        row.archive = {
          id,
          formula: f,
          source: "PX",
          title: variant(id) + " · Phonix archive",
          archiveId: archive[0],
          // Summary and full tar variants may refer to different relaxations.
          hasDos:
            meta[1] === archive[0] && (!meta[2] || meta[2] === archive[1]),
          spaceGroup: archive[1],
          url: archiveUrl(id, archive, local),
        };
        row.minimum = archive[3];
        if (!file) row[3] = archive[2];
      }
      row[6] = meta;
      row[7] = file
        ? "modes"
        : hasBands
          ? "archive"
          : meta?.[1]
            ? "dos"
            : "details";
      if (file || hasBands) ready++;
    } else if (r.expanded) {
      row.expanded = r.expanded;
      row[7] = r.expanded.url ? "expanded" : "metadata";
      if (r.expanded.sg) groups[s][id] = r.expanded.sg;
      if (r.expanded.minimum !== null)
        row.minimum = r.expanded.minimum * 33.35640952;
    } else row[7] = file ? "modes" : "linked";
    const group = groupAt(groups, s, id);
    row.sg = group?.options || (group?.number ? [group.number] : []);
    row.base = "mp-" + base;
    row.lower = f.toLowerCase();
    row.text = (f + " mp-" + id + " " + (t || "")).toLowerCase();
    row.elements = " " + (f.match(/[A-Z][a-z]?/g) || []).join(" ") + " ";
    if (!byId.has(row.base)) byId.set(row.base, []);
    byId.get(row.base).push(row);
    rows.push(row);
  };
  featured.forEach(add);
  for (let i = 0; i < index.length; i++) {
    add(index[i]);
    if (i % 2000 === 1999) await yieldUI();
  }
  for (let i = 0; i < ph.length; i++) {
    const [id, t] = ph[i];
    add([id, info[id][0], "PX", t]);
    if (i % 2000 === 1999) await yieldUI();
  }
  for (let i = 0; i < expanded.length; i++) {
    const e = expanded[i];
    const r = [e.id, e.formula, e.source, sources[e.source]];
    r.expanded = e;
    add(r);
    if (i % 2000 === 1999) await yieldUI();
  }
  const coverage = {};
  for (const r of rows) {
    const c = (coverage[r[2]] ??= { indexed: 0, bands: 0 });
    c.indexed++;
    if (isBand(r)) c.bands++;
  }
  // Stable partition keeps featured materials first and verified bands ahead of summaries.
  const accessible = rows.filter(isBand);
  const spectra = accessible.concat(rows.filter((r) => r[7] === "dos"));
  return {
    spectra,
    items: accessible.concat(rows.filter((r) => !isBand(r))),
    groups,
    byId,
    ready,
    coverage,
  };
}
export function isBand(r) {
  return !["dos", "details", "metadata"].includes(r[7]);
}
export function matchRows(
  catalog,
  query,
  source,
  filter,
  method = "All methods",
) {
  const q = normalize(query),
    sg = /^(?:sg\s*|#)(\d{1,3})$/.exec(q)?.[1];
  const exact = /^mp-\d+$/.test(q);
  const terms = query
    .trim()
    .split(/\s+/)
    .map((t) => [normalize(t), elements.has(t) ? " " + t + " " : null]);
  const selected = exact
    ? catalog.byId.get(q) || []
    : filter === "With spectra" && catalog.spectra
      ? catalog.spectra
      : catalog.items;
  if (
    !q &&
    source === "All sources" &&
    (filter === "All records" ||
      (filter === "With spectra" && !!catalog.spectra)) &&
    method === "All methods"
  )
    return selected;
  const matches = [],
    rest = [];
  for (const row of selected) {
    if (source !== "All sources" && sources[row[2]] !== source) continue;
    if (method !== "All methods" && methods[row[2]] !== method) continue;
    const access = row[7];
    if (
      (filter === "With spectra" && !isBand(row) && access !== "dos") ||
      (filter === "Metadata only" &&
        !["metadata", "details"].includes(access)) ||
      (filter === "Bands only" && !isBand(row)) ||
      (filter === "Full modes" && access !== "modes") ||
      (filter === "Archive bands" && !row.archive) ||
      (filter === "DOS only" && access !== "dos") ||
      (filter === "Imaginary modes" && !(row.minimum < -0.1)) ||
      (filter === "MP40 unstable label" &&
        row.expanded?.status !== "completed-phonon unStable") ||
      (filter === "MP40 stable label" && row.expanded?.status !== "Stable") ||
      (filter === "Fixed volume" &&
        (row[2] !== "PX" || row[0].includes("-"))) ||
      (filter === "Volume relaxed" && !row[0].endsWith("-volrelax")) ||
      (filter === "Multiple sources" &&
        !catalog.byId.get(row.base).some((r) => r[2] !== row[2]))
    )
      continue;
    if (
      q &&
      !exact &&
      !(sg
        ? row.sg.includes(+sg)
        : terms.every(([word, element]) =>
            element
              ? row.elements.includes(element)
              : row.text.includes(word) ||
                row.sg.some((n) => symbols[n] === word),
          ))
    )
      continue;
    (row.lower === q ? matches : rest).push(row);
  }
  return matches.concat(rest);
}

let base,
  catalog,
  refreshing,
  refreshAt = 0,
  knownExpanded = [],
  knownArchive = {};
const listeners = new Set();
async function read(url, options = {}) {
  const res = await fetch(url, { credentials: "omit", ...options });
  if (!res.ok) throw Error("Catalog unavailable");
  return JSON.parse(decode(new Uint8Array(await res.arrayBuffer())));
}
function update(value) {
  catalog = value;
  for (const fn of listeners) fn(value);
}
export function currentCatalog() {
  return catalog;
}
export function subscribe(fn) {
  listeners.add(fn);
  if (catalog) fn(catalog);
  return () => listeners.delete(fn);
}
export function loadCatalog() {
  if (!base) {
    base = Promise.all(
      ["index", "phonix", "phonix-info", "archive-index", "symmetry"].map(
        (name) => {
          const promise = read("data/" + name + ".json.gz");
          return name === "symmetry" ? promise.catch(() => null) : promise;
        },
      ),
    )
      .then(async (x) => {
        knownExpanded = await readExpanded(read, true);
        update(await buildCatalog(x, {}, knownExpanded));
        return x;
      })
      .catch((e) => {
        base = null;
        throw e;
      });
  }
  return base.then((local) => {
    if (!refreshing && Date.now() > refreshAt) {
      refreshAt = Date.now() + 5 * 60 * 1000;
      let queue = Promise.resolve();
      const rebuild = () => {
        queue = queue.then(async () =>
          update(await buildCatalog(local, knownArchive, knownExpanded)),
        );
        return queue;
      };
      refreshing = Promise.all([
        read(feed + "index.json.gz", { signal: AbortSignal.timeout?.(12000) })
          .then((extra) => {
            knownArchive = { ...knownArchive, ...extra };
            return rebuild();
          })
          .catch(() => {}),
        readExpanded(read).then((expanded) => {
          const all = new Map(
            knownExpanded.map((e) => [e.source + ":" + e.id, e]),
          );
          for (const e of expanded) {
            const key = e.source + ":" + e.id;
            const previous = all.get(key);
            if (!previous?.url || (e.url && !previous.local)) all.set(key, e);
          }
          knownExpanded = [...all.values()];
          return rebuild();
        }),
      ])
        .catch(() => {
          refreshAt = Date.now() + 60000;
        })
        .finally(() => {
          refreshing = null;
        });
    }
    return catalog;
  });
}

// A shared link may specify an indexed source and ID, never a network URL.
export async function linkedSpectrum(source, id) {
  const find = () =>
    currentCatalog()
      ?.byId.get("mp-" + id)
      ?.find(
        (row) => row[2] === source && row[0] === id && row[7] === "expanded",
      );
  await loadCatalog();
  const first = find();
  if (first) return first;
  // A new batch might have been added since the last Pages snapshot.
  await refreshing;
  return find();
}
