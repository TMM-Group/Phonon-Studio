import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync as read } from "node:fs";
import init, { analyze_cell } from "@spglib/moyo-wasm";
import { parseStructure } from "../src/parseStructure.js";
import { analyzeInput } from "../src/symmetry.js";
const corundum = `data_alumina
_cell_length_a 4.7597(1)
_cell_length_b 4.7597
_cell_length_c 12.9935
_cell_angle_alpha 90
_cell_angle_beta 90
_cell_angle_gamma 120
_space_group_IT_number 167
_space_group_name_H-M_alt 'R -3 c'
loop_
_atom_site_label
_atom_site_fract_x
_atom_site_fract_y
_atom_site_fract_z
_atom_site_symmetry_multiplicity
Al1 0 0 0.3523 12
O1 0.3065 0 1/4 18`;
test("Corundum asymmetric unit expands to the two expected orbits", async () => {
  await init({
    module_or_path: read("node_modules/@spglib/moyo-wasm/moyo_wasm_bg.wasm"),
  });
  const c = await parseStructure(corundum);
  assert.equal(c.types.length, 30);
  assert.equal(analyzeInput(analyze_cell, c).number, 167);
  await assert.rejects(
    parseStructure(corundum.replace("0.3523 12", "0.3523 6")),
    /multiplicity/,
  );
});
test("Explicit CIF operators and ordered VASP Cartesian positions", async () => {
  const txt =
    corundum.split("_space_group_IT_number")[0] +
    `
loop_
_space_group_symop_operation_xyz
'x,y,z'
'-x,-y,-z'
loop_
_atom_site_type_symbol
_atom_site_fract_x
_atom_site_fract_y
_atom_site_fract_z
_atom_site_occupancy
Al 0.2 0 0.3 1`;
  const c = await parseStructure(txt);
  assert.deepEqual(c.pos[1], [0.8, 0, 0.7]);
  await assert.rejects(
    parseStructure(txt.replace("0.3 1", "0.3 0.5")),
    /occup/,
  );
  const p = await parseStructure(
    "Ge\n2\n1 0 0\n0 1 0\n0 0 1\nGe\n1\nSelective dynamics\nCartesian\n.5 .25 0 T T T",
  );
  assert.deepEqual(p.pos[0], [0.5, 0.25, 0]);
  assert.equal(p.lattice[0][0], 2);
  assert.deepEqual((await parseStructure(read("tests/POSCAR", "utf8"))).types, [
    "Si",
    "Si",
  ]);
});
