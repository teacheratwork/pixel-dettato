// Unit tests of the pure logic and of the drawings. Run: node tests/unit.test.js
"use strict";
const assert = require("assert");
const D = require("../docs/drawings.js");
const L = require("../docs/logic.js");

let n = 0;
function test(name, fn) { fn(); n++; console.log("ok -", name); }

test("every drawing is 10x10 and uses only known colours", () => {
  const ids = new Set();
  D.DRAWINGS.forEach(d => {
    assert.ok(!ids.has(d.id), "duplicate id " + d.id); ids.add(d.id);
    assert.strictEqual(d.rows.length, 10, d.id);
    d.rows.forEach((r, i) => {
      assert.strictEqual(r.length, 10, d.id + " row " + (i + 1));
      r.split("").forEach(k => assert.ok(D.COLORS[k], d.id + " unknown colour " + k));
    });
    assert.ok(L.isValidGrid(d.rows, D.COLORS), d.id);
    assert.ok(!L.isEmpty(d.rows), d.id);
    assert.ok([1, 2, 3].includes(d.stars), d.id);
    assert.ok(d.name, d.id);
  });
  assert.strictEqual(D.DRAWINGS.length, 6);
});

test("drawings are ordered by difficulty", () => {
  const s = D.DRAWINGS.map(d => d.stars);
  assert.deepStrictEqual(s, s.slice().sort());
});

test("every colour of the drawings is in the free palette", () => {
  D.DRAWINGS.forEach(d => L.usedColors(d.rows, D.FREE_PALETTE).forEach(k => assert.ok(D.FREE_PALETTE.includes(k))));
  D.DRAWINGS.forEach(d => {
    const used = new Set(d.rows.join("").replace(/\./g, "").split(""));
    assert.strictEqual(L.usedColors(d.rows, D.FREE_PALETTE).length, used.size, d.id);
  });
});

test("palette colours are distinct and have names", () => {
  const hex = new Set();
  Object.entries(D.COLORS).forEach(([k, c]) => {
    assert.ok(/^#[0-9A-F]{6}$/i.test(c.hex), k);
    assert.ok(!hex.has(c.hex.toUpperCase()), "same colour twice: " + k); hex.add(c.hex.toUpperCase());
    assert.ok(c.one && c.many, k);
  });
});

test("toggle: paint, overwrite, erase", () => {
  let g = L.emptyGrid();
  g = L.toggleCell(g, 2, 3, "R");
  assert.strictEqual(g[2], "...R......");
  g = L.toggleCell(g, 2, 3, "V");            // other colour overwrites
  assert.strictEqual(g[2], "...V......");
  g = L.toggleCell(g, 2, 3, "V");            // same colour erases
  assert.strictEqual(g[2], "..........");
  g = L.toggleCell(g, 0, 0, "G");
  g = L.toggleCell(g, 9, 9, "G");
  assert.strictEqual(g[0], "G.........");
  assert.strictEqual(g[9], ".........G");
  assert.ok(L.isValidGrid(g, D.COLORS));
});

test("toggle does not modify the original grid", () => {
  const g = L.emptyGrid();
  L.toggleCell(g, 1, 1, "R");
  assert.ok(L.isEmpty(g));
});

test("row descriptions read like the teacher's example", () => {
  assert.strictEqual(L.describeRow("...VVVV...", D.COLORS), "3 bianchi, 4 verdi, 3 bianchi");
  assert.strictEqual(L.describeRow("..........", D.COLORS), "10 bianchi");
  assert.strictEqual(L.describeRow("GGGGGGGGGG", D.COLORS), "10 gialli");
  assert.strictEqual(L.describeRow(".R........", D.COLORS), "1 bianco, 1 rosso, 8 bianchi");
  assert.strictEqual(L.describeRow("BBTT.SSPPA", D.COLORS), "2 blu, 2 verde acqua, 1 bianco, 2 rosa, 2 viola, 1 arancione");
  assert.strictEqual(L.describeRow("ZZ.N..N.ZZ", D.COLORS), "2 azzurri, 1 bianco, 1 nero, 2 bianchi, 1 nero, 1 bianco, 2 azzurri");
});

test("every run of every drawing adds up to 10", () => {
  D.DRAWINGS.forEach(d => d.rows.forEach(r => {
    const sum = L.describeRow(r, D.COLORS).split(", ").reduce((a, p) => a + parseInt(p, 10), 0);
    assert.strictEqual(sum, 10, d.id + " " + r);
  }));
});

test("differences", () => {
  const model = D.DRAWINGS[1].rows;
  assert.strictEqual(L.differences(model.slice(), model).length, 0);
  assert.strictEqual(L.differences(L.emptyGrid(), model).length, model.join("").replace(/\./g, "").length);
  const g = L.toggleCell(model, 0, 0, "R");
  assert.deepStrictEqual(L.differences(g, model), [{ r: 0, c: 0 }]);
});

test("invalid saved grids are rejected", () => {
  assert.ok(!L.isValidGrid(null, D.COLORS));
  assert.ok(!L.isValidGrid("x", D.COLORS));
  assert.ok(!L.isValidGrid(L.emptyGrid().slice(1), D.COLORS));
  const bad = L.emptyGrid(); bad[3] = "....X.....";
  assert.ok(!L.isValidGrid(bad, D.COLORS));
  const short = L.emptyGrid(); short[0] = ".........";
  assert.ok(!L.isValidGrid(short, D.COLORS));
});

console.log(`\n${n} tests passed`);
