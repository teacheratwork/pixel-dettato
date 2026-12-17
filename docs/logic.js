/* Pure logic of "Pixel di Natale": no DOM here, so Node can test it (tests/unit.test.js).
 * A grid is an array of 10 strings of 10 characters ("." = empty), like the drawings.
 */
(function (root) {
  "use strict";
  var SIZE = 10;

  function emptyGrid() {
    var rows = [];
    for (var r = 0; r < SIZE; r++) rows.push(new Array(SIZE + 1).join("."));
    return rows;
  }

  // The click rule asked by the teacher: clicking a square with the colour it already
  // has empties it; clicking with any other colour paints (overwrites) it.
  function toggleCell(grid, r, c, color) {
    var current = grid[r].charAt(c);
    var next = current === color ? "." : color;
    var out = grid.slice();
    out[r] = grid[r].substring(0, c) + next + grid[r].substring(c + 1);
    return out;
  }

  // Runs of equal squares in one row: "...GGGG..." -> [{key:".",n:3},{key:"G",n:4},{key:".",n:3}]
  function runs(row) {
    var out = [];
    for (var i = 0; i < row.length; i++) {
      var k = row.charAt(i);
      if (out.length && out[out.length - 1].key === k) out[out.length - 1].n++;
      else out.push({ key: k, n: 1 });
    }
    return out;
  }

  // What the dictating child reads: "3 bianchi, 4 gialli, 3 bianchi"
  function describeRow(row, colors) {
    return runs(row).map(function (run) {
      var c = colors[run.key];
      return run.n + " " + (run.n === 1 ? c.one : c.many);
    }).join(", ");
  }

  // Squares that differ from the model: [{r, c}]
  function differences(grid, model) {
    var out = [];
    for (var r = 0; r < SIZE; r++)
      for (var c = 0; c < SIZE; c++)
        if (grid[r].charAt(c) !== model[r].charAt(c)) out.push({ r: r, c: c });
    return out;
  }

  // Colours used by a drawing, in palette order, without the empty square
  function usedColors(rows, order) {
    var seen = {};
    rows.join("").split("").forEach(function (k) { if (k !== ".") seen[k] = true; });
    return order.filter(function (k) { return seen[k]; });
  }

  function isEmpty(grid) {
    return grid.join("").replace(/\./g, "") === "";
  }

  // A grid read back from localStorage is trusted only if it has the right shape and colours
  function isValidGrid(grid, colors) {
    if (!Array.isArray(grid) || grid.length !== SIZE) return false;
    return grid.every(function (row) {
      return typeof row === "string" && row.length === SIZE &&
        row.split("").every(function (k) { return Object.prototype.hasOwnProperty.call(colors, k); });
    });
  }

  var api = {
    SIZE: SIZE, emptyGrid: emptyGrid, toggleCell: toggleCell, runs: runs, describeRow: describeRow,
    differences: differences, usedColors: usedColors, isEmpty: isEmpty, isValidGrid: isValidGrid
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PD_LOGIC = api;
})(this);
