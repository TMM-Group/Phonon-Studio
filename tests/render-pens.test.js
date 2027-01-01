import { test } from "node:test";
import assert from "node:assert/strict";
import { geometry } from "../src/crystal.js";
import { renderer } from "../src/render.js";

const unit = {
  lattice: [
    [5, 0, 0],
    [0, 5, 0],
    [0, 0, 5],
  ],
  types: ["Ga", "As"],
  pos: [
    [0, 0, 0],
    [0.25, 0.25, 0.25],
  ],
};
const camera = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

test("Cell quads follow the edge count, colors and export resolution. Bond width stays physical.", () => {
  const calls = [],
    uniforms = {},
    divisors = [];
  let uploads = 0;
  const set = (name, value) => {
    uniforms[name] = value;
  };
  const gl = new Proxy(
    {
      getShaderParameter: () => true,
      getProgramParameter: () => true,
      getUniformLocation: (_, name) => name,
      uniform1i: set,
      uniform1f: set,
      uniform3fv: set,
      vertexAttribDivisor: (slot, n) => divisors.push([slot, n]),
      bufferData: () => {
        uploads++;
      },
      drawArraysInstanced: (_, start, n, count) =>
        calls.push({ ...uniforms, n, count }),
    },
    { get: (obj, k) => obj[k] ?? (() => {}) },
  );
  const canvas = { getContext: () => gl, width: 600, height: 450 };
  const e = renderer(canvas);
  const g = geometry(unit, [1, 1, 1]);
  g.edges = g.edges.slice(0, 18);
  const settings = {
    cell: true,
    bonds: true,
    style: "Ball and stick",
    size: 1,
    cellColor: "#ff8000",
    cellStyle: "Dotted",
    cellWidth: 4,
    bondWidth: 0.25,
    bondSplit: true,
    bondStyle: "Dashed",
  };
  e.draw(g, null, camera, [50, 0, 0], settings, 0);
  assert.deepEqual(divisors, [
    [1, 1],
    [2, 1],
  ]);
  const [cell, bond] = calls;
  assert.deepEqual([cell.kind, cell.n, cell.count], [3, 4, 3]);
  assert.equal(cell.penStyle, 3);
  assert.equal(cell.penRadius, 2 / 50);
  assert.deepEqual(cell.penColor, [1, 128 / 255, 0]);
  assert.deepEqual(
    [bond.kind, bond.penStyle, bond.penRadius, bond.splitBond],
    [1, 2, 0.125, 1],
  );
  canvas.width *= 4;
  canvas.height *= 4;
  calls.length = 0;
  e.draw(
    g,
    null,
    camera,
    [200, 0, 0],
    {
      ...settings,
      bondStyle: "Cylinder",
      bondSplit: false,
      bondColor: "#0080ff",
    },
    0,
  );
  assert.equal(calls[0].penRadius, cell.penRadius);
  assert.equal(calls[1].penRadius, bond.penRadius);
  assert.deepEqual(calls[1].penColor, [0, 128 / 255, 1]);
  assert.equal(calls[1].penStyle, 0);
  assert.equal(calls[1].splitBond, 0);
  assert.equal(uploads, 1);
  e.dispose();
});
