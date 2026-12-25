// Ordered, periodic structures for symmetry analysis. Do not infer site
// occupations or fill vacancies in disordered data.
import init, {
  operations_from_number,
  space_group_type,
  hall_symbol_entries_from_number,
} from "@spglib/moyo-wasm";

const elements = new Set(
  "H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og".split(
    " ",
  ),
);
const check = (
  v,
  msg = "Invalid structure. Supply an ordered CIF or VASP 5 POSCAR.",
) => {
  if (!v) throw Error(msg);
};
const num = (v) => {
  const t = String(v)
    .replace(/\(\d+\)(?=[Ee]|$)/, "")
    .replace(/[dD]/, "e");
  const [a, b = 1] = t.split("/");
  const x = Number(a) / Number(b);
  check(
    t && t.split("/").length <= 2 && Number.isFinite(x) && Math.abs(x) < 1e9,
    "Invalid coordinate or lattice parameter.",
  );
  return x;
};
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const cross = (a, b) =>
  a.map(
    (_, i) => a[(i + 1) % 3] * b[(i + 2) % 3] - a[(i + 2) % 3] * b[(i + 1) % 3],
  );
const det = (l) => dot(l[0], cross(l[1], l[2]));
function frac(x, l) {
  const volume = det(l);
  check(Math.abs(volume) > 1e-8, "Degenerate lattice.");
  return l.map(
    (_, i) => dot(x, cross(l[(i + 1) % 3], l[(i + 2) % 3])) / volume,
  );
}
const wrap = (p) => p.map((x) => x - Math.floor(x));
function poscar(text) {
  const rows = text
    .trim()
    .split(/\r?\n/)
    .map((r) => r.trim().split(/\s+/));
  const triple = (r) => {
    check(r?.length >= 3);
    return r.slice(0, 3).map(num);
  };
  const lattice = rows.slice(2, 5).map(triple);
  check(
    lattice.length === 3 && Math.abs(det(lattice)) > 1e-8,
    "Missing or degenerate POSCAR lattice.",
  );
  const scales = rows[1].map(num);
  check([1, 3].includes(scales.length));
  const a =
    scales[0] < 0 ? Math.cbrt(-scales[0] / Math.abs(det(lattice))) : scales[0];
  const scale = scales.length === 1 ? [a, a, a] : scales;
  check(scale.every((x) => x > 0));
  const scaled = (t) => t.map((v, i) => v * scale[i]);
  const symbols = rows[5],
    counts = rows[6]?.map(num);
  check(
    symbols?.every((v) => elements.has(v)) && symbols.length === counts?.length,
    "Include element symbols before the POSCAR atom counts.",
  );
  check(
    counts.every((n) => Number.isInteger(n) && n > 0) &&
      counts.reduce((x, y) => x + y) <= 2048,
    "Use a positive count for each species and at most 2,048 sites.",
  );
  const types = symbols.flatMap((v, i) => Array(counts[i]).fill(v));
  let j = /^s/i.test(rows[7]?.[0]) ? 8 : 7;
  check(
    /^[dck]/i.test(rows[j]?.[0]),
    "Expected Direct or Cartesian coordinates.",
  );
  const direct = /^d/i.test(rows[j++][0]);
  const pos = types.map(() => {
    const v = triple(rows[j++]);
    return wrap(direct ? v : frac(v, lattice));
  });
  return { types, pos, lattice: lattice.map(scaled) };
}

// Parse the affine x,y,z grammar explicitly. File contents are never executed.
function operation(expr) {
  const parts = expr.toLowerCase().replace(/\s/g, "").split(",");
  check(
    parts.length === 3,
    "Expected three components in each symmetry operation.",
  );
  const terms = parts.map((c) => {
    const tokens = c.match(/[+-]?(?:[xyz]|\d+(?:\.\d+)?(?:\/\d+)?)/g);
    check(tokens?.join("") === c, "Unsupported CIF symmetry operation.");
    const t = [0, 0, 0, 0];
    for (const token of tokens) {
      const idx = "xyz".indexOf(token.at(-1));
      if (idx >= 0) t[idx] += token.startsWith("-") ? -1 : 1;
      else t[3] += num(token);
    }
    return t;
  });
  check(
    Math.abs(det(terms.map((r) => r.slice(0, 3)))) === 1,
    "Invalid rotation in CIF.",
  );
  return (v) => terms.map((r) => dot(r.slice(0, 3), v) + r[3]);
}

function readCif(text) {
  const tokens = [];
  let block = false;
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith(";")) {
      block = !block;
      if (block) tokens.push("");
      continue;
    }
    if (block) continue;
    for (const m of line.matchAll(/(?:^|\s)(?:'([^']*)'|"([^"]*)"|(\S+))/g)) {
      if (m[3]?.startsWith("#")) break;
      tokens.push(m[1] ?? m[2] ?? m[3]);
    }
  }
  const tags = new Map(),
    key = (x) => x.toLowerCase().replaceAll(".", "_");
  let data = 0;
  for (let i = 0; i < tokens.length;) {
    const label = key(tokens[i++]);
    if (label.startsWith("data_")) {
      check(++data === 1, "Use one CIF data block at a time.");
      continue;
    }
    if (label === "loop_") {
      const names = [];
      while (tokens[i]?.startsWith("_")) names.push(key(tokens[i++]));
      check(names.length, "Empty CIF loop.");
      const start = i;
      while (
        i < tokens.length &&
        !/^(?:_|loop_|stop_|data_|save_)/i.test(tokens[i])
      )
        i++;
      check((i - start) % names.length === 0, "Incomplete row in CIF loop.");
      names.forEach((name, k) => {
        const values = [];
        for (let j = start + k; j < i; j += names.length)
          values.push(tokens[j]);
        tags.set(name, values);
      });
    } else if (label.startsWith("_")) tags.set(label, [tokens[i++]]);
  }
  return tags;
}
async function symops(t) {
  const rows =
    t.get("_space_group_symop_operation_xyz") ||
    t.get("_symmetry_equiv_pos_as_xyz");
  if (rows?.length) {
    check(rows.length <= 384);
    return rows.map(operation);
  }
  const sg =
    t.get("_space_group_it_number")?.[0] ||
    t.get("_symmetry_int_tables_number")?.[0];
  const symbol =
    t.get("_space_group_name_h-m_alt")?.[0] ||
    t.get("_symmetry_space_group_name_h-m")?.[0];
  if (!sg && !symbol) return [(v) => v];
  const clean = (s) => s.toLowerCase().replace(/[ _]/g, "");
  const [hm, choice] = (symbol || "").split(":");
  await init();
  let n = Number(sg);
  if (!sg && hm)
    for (let i = 1; i <= 230; i++) {
      const entry = space_group_type(i);
      if ([entry.hm_short, entry.hm_full].map(clean).includes(clean(hm))) {
        n = i;
        break;
      }
    }
  check(
    Number.isInteger(n) && n > 0 && n <= 230,
    "Provide the CIF space-group number or explicit symmetry operations.",
  );
  const entries = hall_symbol_entries_from_number(n);
  const setting =
    choice || t.get("_space_group_it_coordinate_system_code")?.[0];
  const hall =
    setting && entries.find((e) => clean(e.setting) === clean(setting));
  check(!setting || hall, "Use explicit operations for this CIF setting.");
  if (!hall && entries.some((e) => /^1/.test(e.setting)))
    throw Error(
      "Specify the CIF origin choice or include explicit symmetry operations.",
    );
  const ops = operations_from_number(
    n,
    hall
      ? { type: "HallNumber", value: hall.hall_number }
      : { type: "Standard" },
    false,
  );
  return ops.map(
    ({ rotation: r, translation: u }) =>
      (v) =>
        u.map((x, i) => x + r[i] * v[0] + r[i + 3] * v[1] + r[i + 6] * v[2]),
  );
}
async function cif(text) {
  const t = readCif(text);
  const val = (k) => num(t.get("_cell_" + k)?.[0]);
  const [a, b, c] = ["a", "b", "c"].map((x) => val("length_" + x));
  const [al, be, ga] = ["alpha", "beta", "gamma"].map(
    (x) => (val("angle_" + x) * Math.PI) / 180,
  );
  check(
    [a, b, c].every((x) => x > 0) &&
      [al, be, ga].every((x) => x > 0 && x < Math.PI),
  );
  const x = Math.cos(be),
    y = (Math.cos(al) - x * Math.cos(ga)) / Math.sin(ga);
  const lattice = [
    [a, 0, 0],
    [b * Math.cos(ga), b * Math.sin(ga), 0],
    [c * x, c * y, c * Math.sqrt(1 - x * x - y * y)],
  ];
  check(det(lattice) > 1e-8, "Invalid CIF lattice parameters.");
  const labels = t.get("_atom_site_type_symbol") || t.get("_atom_site_label");
  const cart = t.has("_atom_site_cartn_x") && !t.has("_atom_site_fract_x");
  const cols = ["x", "y", "z"].map((k) =>
    t.get("_atom_site_" + (cart ? "cartn_" : "fract_") + k),
  );
  check(
    labels?.length && cols.every((l) => l?.length === labels.length),
    "Expected atom symbols and three coordinates in the CIF.",
  );
  const ops = await symops(t);
  check(labels.length * ops.length <= 400000, "CIF expansion is too large.");
  const pos = [],
    types = [];
  for (const [i, label] of labels.entries()) {
    const el = label.match(/^[A-Z][a-z]?/)?.[0];
    check(elements.has(el), "Use standard element symbols in the CIF.");
    check(
      num(t.get("_atom_site_occupancy")?.[i] ?? 1) === 1,
      "Partially occupied CIF sites are unsupported. Use an ordered crystal.",
    );
    const v = cols.map((c) => num(c[i]));
    const q = cart ? frac(v, lattice) : v;
    const orbit = [];
    for (const op of ops) {
      const site = wrap(op(q));
      if (
        !orbit.some((p) =>
          p.every(
            (a, k) => Math.abs(a - site[k] - Math.round(a - site[k])) < 1e-5,
          ),
        )
      )
        orbit.push(site);
    }
    const mult = t.get("_atom_site_symmetry_multiplicity")?.[i];
    if (mult)
      check(
        num(mult) === orbit.length,
        "CIF multiplicity does not match the symmetry operators. Verify the setting.",
      );
    for (const site of orbit) {
      pos.push(site);
      types.push(el);
      check(
        pos.length <= 2048,
        "Choose a smaller cell with at most 2,048 sites.",
      );
    }
  }
  return { types, pos, lattice };
}
export async function parseStructure(text) {
  check(text.length < 4e6, "Choose a structural file smaller than 4 MB.");
  const cell = /^\s*(data_|_cell_)/im.test(text)
    ? await cif(text)
    : poscar(text);
  check(cell.pos.length && cell.pos.every((x) => x.every(Number.isFinite)));
  return cell;
}
