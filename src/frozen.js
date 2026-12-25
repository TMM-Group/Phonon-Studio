import { strToU8, zipSync } from "fflate";

const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
const cross = (u, v) => [
  u[1] * v[2] - u[2] * v[1],
  u[2] * v[0] - u[0] * v[2],
  u[0] * v[1] - u[1] * v[0],
];
const norm = (u) => Math.hypot(...u);
const wrap = (f) => ((f % 1) + 1) % 1;
const vectorText = (v) => v.map((a) => a.toFixed(12)).join(" ");
const limitAtoms = 20000;
const bound = 200000;
// Match the library threshold (−0.1 cm⁻¹). Tiny negative acoustic
// residuals remain selectable by index, but do not trigger auto-selection.
export const imaginaryThreshold = -0.1 / 33.3564095198152;

// Exact diagonal repeat periods for the entered q, allowing small roundoff
// in the printed reciprocal coordinates. Never substitute a different q.
export function period(q) {
  if (!Number.isFinite(q)) return null;
  for (let n = 1; n <= 192; n++)
    if (
      Math.abs(n * q - Math.round(n * q)) <=
      (q === Number(q.toFixed(7)) ? Math.max(1e-6, n * 5.01e-8) : 1e-6)
    )
      return n;
  return null;
}
export function supercell(q, sites) {
  const repeats = q.map(period);
  if (repeats.includes(null))
    throw Error(
      "No commensurate diagonal repeat ≤192 for this q. Choose a symmetry point or another q.",
    );
  const atoms = sites * repeats[0] * repeats[1] * repeats[2];
  if (!atoms || atoms > limitAtoms)
    throw Error(
      "This q requires " +
        atoms.toLocaleString("en-US") +
        " atoms in a diagonal cell. Choose a smaller repeat (up to 20,000 atoms).",
    );
  return { repeats, atoms };
}
export function scanGrid(start, end, intervals) {
  if (
    ![start, end, intervals].every(Number.isFinite) ||
    !Number.isInteger(intervals) ||
    intervals < 1 ||
    intervals > 100
  )
    throw Error("Set finite endpoints and 1–100 whole intervals.");
  if (Math.max(Math.abs(start), Math.abs(end)) > 5 || end <= start)
    throw Error("Choose increasing endpoints between −5 and 5 Å.");
  const a = Array.from({ length: intervals + 1 }, (_, i) =>
    Number((start + ((end - start) * i) / intervals).toFixed(12)),
  );
  if (a.some((v, i) => i && v <= a[i - 1]))
    throw Error("Amplitude spacing is too small.");
  return a;
}
export function checkScan(m, q, from, to, intervals, phase) {
  if (!m?.vectors || !m.types.length || m.pathOnly)
    throw Error("A phonon eigenvector and crystal structure are required.");
  if (!Number.isFinite(phase) || Math.abs(phase) > 360)
    throw Error("Set the phase between −360° and 360°.");
  const { repeats, atoms } = supercell(q, m.types.length);
  const grid = scanGrid(from, to, intervals);
  if (atoms * grid.length > bound)
    throw Error(
      "Too many positions in this ZIP. Reduce the interval count or choose a smaller supercell (200,000 positions per scan).",
    );
  return { grid, repeats, atoms };
}
export function lowestImaginary(m) {
  if (!m?.vectors || m.pathOnly) return null;
  let k = -1;
  for (let t = 0; t < m.freq.length; t++) {
    if (
      !Number.isFinite(m.freq[t]) ||
      m.freq[t] >= imaginaryThreshold ||
      (k >= 0 && m.freq[t] >= m.freq[k] - 1e-8)
    )
      continue;
    const i = Math.floor(t / m.nb);
    try {
      supercell(m.q[i], m.types.length);
    } catch {
      continue;
    }
    k = t;
  }
  return k < 0 ? null : { i: Math.floor(k / m.nb), b: k % m.nb };
}

// 'u' contains Cartesian displacement phasors from data.js. Any supplied
// mass factors and atomic basis phases have already been applied there.
export function buildMode(m, q, u, phase = 0) {
  const { repeats } = supercell(q, m.types.length);
  if (
    !m.vectors ||
    m.pathOnly ||
    !u ||
    u.length !== 6 * m.types.length ||
    !u.every(Number.isFinite)
  )
    throw Error(
      "A complete, finite eigenvector is required for the selected mode.",
    );
  if (m.types.some((t) => !/^[A-Z][a-z]?$/.test(t)))
    throw Error("POSCAR and CIF need standard elemental symbols on all sites.");
  const A = m.lattice.map((v, k) => v.map((x) => x * repeats[k]));
  const volume = dot(A[0], cross(A[1], A[2]));
  if (!Number.isFinite(volume) || Math.abs(volume) < 1e-10)
    throw Error("The source cell is singular.");
  const swap = volume < 0;
  if (swap) [A[0], A[1]] = [A[1], A[0]];
  const inverse = A.map((_, k) =>
    cross(A[(k + 1) % 3], A[(k + 2) % 3]).map((t) => t / Math.abs(volume)),
  );
  const species = new Map(m.types.map((t) => [t, []]));
  const usedQ = q.map((t, k) => Math.round(t * repeats[k]) / repeats[k]);
  let max = 0;
  for (let i = 0; i < repeats[0]; i++)
    for (let j = 0; j < repeats[1]; j++)
      for (let k = 0; k < repeats[2]; k++) {
        const cell = [i, j, k];
        const a = 2 * Math.PI * dot(usedQ, cell) + (phase * Math.PI) / 180;
        const c = Math.cos(a),
          s = Math.sin(a);
        for (let n = 0; n < m.types.length; n++) {
          const p = m.pos[n].map((x, d) => (x + cell[d]) / repeats[d]);
          if (swap) [p[0], p[1]] = [p[1], p[0]];
          const dir = [0, 1, 2].map(
            (d) => c * u[6 * n + d] - s * u[6 * n + d + 3],
          );
          max = Math.max(max, norm(dir));
          species
            .get(m.types[n])
            .push({ species: m.types[n], site: n + 1, cell, p, dir });
        }
      }
  if (!(max > 1e-7))
    throw Error(
      "The real displacement vanishes at this phase. Change the phase by 90° or choose another mode.",
    );
  const atoms = Array.from(species.values()).flat();
  for (const atom of atoms) {
    atom.dir = atom.dir.map((x) => x / max);
    atom.delta = inverse.map((v) => dot(v, atom.dir));
  }
  return {
    lattice: A,
    atoms,
    usedQ,
    repeats,
    swap,
    symbols: [...species.keys()],
    counts: [...species.values()].map((v) => v.length),
  };
}

function position(atom, a) {
  return atom.p.map((x, d) => wrap(x + a * atom.delta[d]));
}
function poscar(mode, a) {
  return [
    "Phonon Studio  A=" + a + " angstrom",
    "1.0",
    ...mode.lattice.map(vectorText),
    mode.symbols.join(" "),
    mode.counts.join(" "),
    "Direct",
    ...mode.atoms.map((atom) => vectorText(position(atom, a))),
    "",
  ].join("\n");
}
function cif(mode, a) {
  const A = mode.lattice;
  const angle = (u, v) =>
    (180 / Math.PI) *
    Math.acos(Math.max(-1, Math.min(1, dot(u, v) / (norm(u) * norm(v)))));
  return [
    "data_phonon_studio",
    "_symmetry_space_group_name_H-M 'P 1'",
    "_symmetry_Int_Tables_number 1",
    ...A.map((v, i) => "_cell_length_" + "abc"[i] + " " + norm(v).toFixed(12)),
    ...["alpha", "beta", "gamma"].map(
      (v, i) =>
        "_cell_angle_" +
        v +
        " " +
        angle(A[(i + 1) % 3], A[(i + 2) % 3]).toFixed(12),
    ),
    "loop_",
    "_symmetry_equiv_pos_as_xyz",
    "'x,y,z'",
    "loop_",
    "_atom_site_label",
    "_atom_site_type_symbol",
    "_atom_site_fract_x",
    "_atom_site_fract_y",
    "_atom_site_fract_z",
    "_atom_site_occupancy",
    ...mode.atoms.map(
      (atom, i) =>
        atom.species +
        (i + 1) +
        " " +
        atom.species +
        " " +
        vectorText(position(atom, a)) +
        " 1",
    ),
    "",
  ].join("\n");
}
export function scanZip({
  m,
  q,
  vector,
  frequency,
  selection,
  phase,
  start,
  end,
  intervals,
  citation,
}) {
  const { grid } = checkScan(m, q, start, end, intervals, phase);
  const mode = buildMode(m, q, vector, phase);
  const files = {};
  const csv = ["frame,amplitude_A,energy_eV"];
  grid.forEach((a, i) => {
    const folder = "step_" + String(i).padStart(3, "0");
    files[folder + "/POSCAR"] = strToU8(poscar(mode, a));
    files[folder + "/structure.cif"] = strToU8(cif(mode, a));
    csv.push(folder + "," + a + ",");
  });
  files["scan.csv"] = strToU8(csv.join("\n") + "\n");
  const directions = [
    "atom,element,input_site,R1,R2,R3,x0_frac,y0_frac,z0_frac,dx,dy,dz",
  ];
  mode.atoms.forEach((atom, i) =>
    directions.push(
      [
        i + 1,
        atom.species,
        atom.site,
        ...atom.cell,
        ...atom.p,
        ...atom.dir,
      ].join(","),
    ),
  );
  files["displacements.csv"] = strToU8(directions.join("\n") + "\n");
  const manifest = {
    q_index: selection.i + 1,
    branch: selection.b + 1,
    frequency_THz: frequency,
    source_q: q,
    periodic_q: mode.usedQ,
    phase_degrees: phase,
    diagonal_repetitions: mode.repeats,
    swapped_first_two_axes: mode.swap,
    lattice_rows_A: mode.lattice,
    atoms: mode.atoms.length,
    amplitudes_A: grid,
    citation,
  };
  files["mode.json"] = strToU8(JSON.stringify(manifest, null, 2) + "\n");
  files["README.txt"] = strToU8(
    [
      "Phonon Studio · Frozen phonon scan",
      "",
      "The structures are a fixed-cell scan of one supplied eigenvector.",
      "For input cell translation R, d = Re[u exp(i (2π q·R + phase))].",
      "u is the complex Cartesian displacement phasor used by the viewer.",
      "Each structure has displacement A d/max_atoms(|d|) in angstrom.",
      "The sign depends on the mode gauge. This is not a mass-weighted coordinate.",
      "Displacements are Cartesian in the original POSCAR frame. CIF may rotate the axes.",
      "Positions are wrapped into the supercell. See displacements.csv for unwrapped references.",
      "Indices start at 1. The diagonal repeats use the source lattice.",
      "For a left-handed input, output basis axes 1 and 2 are exchanged.",
      "CIF P1 lists all sites explicitly. Actual symmetry is not assigned.",
      "",
      "Use each step folder for an independent single-point energy calculation.",
      "Generate matching pseudopotentials in POSCAR element order. Keep numerical",
      "settings, k mesh, magnetism and cell fixed. Do not relax the mode away.",
      "Check for close contacts at large A. Compare total energies for one supercell.",
      "Fill energy_eV in scan.csv or run the repository's scripts/frozen_scan.py.",
      "Load the resulting CSV in Frozen phonon to inspect E(A). A double well",
      "is not guaranteed. Degenerate directions and phases may give different curves.",
      "",
      citation,
      "",
    ].join("\n"),
  );
  return zipSync(files, { level: 3 });
}

export function readEnergies(text, grid) {
  const lines = text
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n/);
  const names = lines
    .shift()
    .trim()
    .split(",")
    .map((x) => x.trim());
  const a = names.indexOf("amplitude_A"),
    e = names.indexOf("energy_eV");
  if (a < 0 || e < 0 || !grid || lines.length !== grid.length)
    throw Error(
      "Use the current scan.csv with one energy_eV for every amplitude_A.",
    );
  const rows = lines
    .map((line) => {
      const v = line.split(",").map((x) => x.trim());
      if (!v[a] || !v[e] || !Number.isFinite(+v[a]) || !Number.isFinite(+v[e]))
        throw Error("Fill every energy in eV per supercell.");
      return [+v[a], +v[e]];
    })
    .sort((a, b) => a[0] - b[0]);
  if (rows.some((r, i) => Math.abs(grid[i] - r[0]) > 1e-9))
    throw Error("The CSV amplitudes do not match this scan.");
  return rows;
}
