/* "Pixel di Natale" — screens and interaction.
 *
 * Flow: home (who are you? dictate / colour) -> choose (drawing 1-6 or free) -> play.
 * Modes on the play screen:
 *   detta        dictating a ready drawing: one row highlighted, optional counts
 *   colora       colouring a ready drawing: palette, click rule, "Controlla"
 *   libero-disegna  free mode, dictating child first draws their own picture
 *   libero-detta    ...then dictates it (same view as "detta", on their own grid)
 *   libero-colora   free mode, colouring child: full palette, no check
 * Grids of the colouring/drawing child are saved in localStorage, so a reload loses nothing.
 */
(function () {
  "use strict";
  var D = window.PD_DATA, L = window.PD_LOGIC;
  var COLORS = D.COLORS, SIZE = D.SIZE;
  var STORE = "pixel-dettato:v1:";

  var state = {
    role: null,        // "detta" | "colora"
    drawing: null,     // one of D.DRAWINGS, or null for the free drawing
    mode: null,        // see the header
    grid: L.emptyGrid(),
    color: null,       // selected colour key
    row: 0,            // highlighted row when dictating
    wrong: {}          // "r,c" -> true: squares marked with a red X after "Controlla"
  };

  var $ = function (id) { return document.getElementById(id); };

  // ---------- saving ----------
  function storeKey() {
    return STORE + state.mode.replace("libero-detta", "libero-disegna") + ":" + (state.drawing ? state.drawing.id : "libero");
  }
  function save() {
    try { localStorage.setItem(storeKey(), JSON.stringify(state.grid)); } catch (e) { /* private mode: no saving */ }
  }
  function load() {
    try {
      var g = JSON.parse(localStorage.getItem(storeKey()));
      if (L.isValidGrid(g, COLORS)) return g;
    } catch (e) { /* nothing saved or unreadable */ }
    return L.emptyGrid();
  }

  // ---------- screens ----------
  function show(id) {
    $("confetti").innerHTML = "";
    ["home", "choose", "play"].forEach(function (s) { $(s).hidden = s !== id; });
    window.scrollTo(0, 0);
  }

  function chooseRole(role) {
    state.role = role;
    $("choose-title").textContent = role === "detta" ? "🗣️ Detto: scegli il disegno" : "🖍️ Coloro: scegli il disegno";
    var list = $("drawing-list");
    list.innerHTML = "";
    D.DRAWINGS.forEach(function (d, i) {
      var b = document.createElement("button");
      b.className = "drawing";
      b.id = "drawing-" + (i + 1);
      b.innerHTML = '<span class="drawing-num">' + (i + 1) + '</span><span class="stars">' +
        "★★★".slice(0, d.stars) + '<i>' + "★★★".slice(d.stars) + "</i></span>";
      b.addEventListener("click", function () { startDrawing(d); });
      list.appendChild(b);
    });
    var free = document.createElement("button");
    free.className = "drawing free";
    free.id = "drawing-libero";
    free.innerHTML = '<span class="drawing-num">🎨</span><span class="free-name">Disegno libero</span>';
    free.addEventListener("click", function () { startDrawing(null); });
    list.appendChild(free);
    show("choose");
  }

  function startDrawing(drawing) {
    state.drawing = drawing;
    if (drawing) state.mode = state.role;
    else state.mode = state.role === "detta" ? "libero-disegna" : "libero-colora";
    state.row = 0;
    state.wrong = {};
    state.grid = state.mode === "detta" ? drawing.rows.slice() : load();
    var palette = drawing ? L.usedColors(drawing.rows, D.FREE_PALETTE) : D.FREE_PALETTE;
    state.color = palette[0];
    buildPalette(palette);
    $("message").textContent = "";
    $("message").className = "message";
    render();
    show("play");
  }

  // ---------- board ----------
  function buildBoard() {
    var board = $("board");
    board.innerHTML = "";
    var head = document.createElement("div");
    head.className = "brow head";
    head.innerHTML = '<span class="rlabel"></span>';
    for (var c = 0; c < SIZE; c++) head.innerHTML += '<span class="clabel">' + (c + 1) + "</span>";
    board.appendChild(head);
    for (var r = 0; r < SIZE; r++) {
      var row = document.createElement("div");
      row.className = "brow";
      row.dataset.r = r;
      var lab = document.createElement("span");
      lab.className = "rlabel";
      lab.textContent = r + 1;
      row.appendChild(lab);
      for (var c2 = 0; c2 < SIZE; c2++) {
        var cell = document.createElement("button");
        cell.className = "cell";
        cell.dataset.r = r;
        cell.dataset.c = c2;
        cell.setAttribute("aria-label", "riga " + (r + 1) + ", quadretto " + (c2 + 1));
        row.appendChild(cell);
      }
      board.appendChild(row);
    }
  }

  function isDictating() { return state.mode === "detta" || state.mode === "libero-detta"; }

  function onBoardClick(e) {
    var cell = e.target.closest(".cell");
    var row = e.target.closest(".brow");
    if (isDictating()) {                       // dictating: a click picks the row to read
      if (row && row.dataset.r !== undefined) { state.row = +row.dataset.r; render(); }
      return;
    }
    if (!cell || !state.color) return;
    var r = +cell.dataset.r, c = +cell.dataset.c;
    state.grid = L.toggleCell(state.grid, r, c, state.color);
    delete state.wrong[r + "," + c];
    save();
    render();
  }

  function render() {
    var dict = isDictating();
    var d = state.drawing;
    var titles = {
      "detta": "🗣️ Detto: " + (d ? d.name : ""),
      "colora": "🖍️ Coloro il disegno n. " + (d ? D.DRAWINGS.indexOf(d) + 1 : ""),
      "libero-disegna": "🎨 Disegno libero: prima disegna, poi detta",
      "libero-detta": "🗣️ Detto il mio disegno",
      "libero-colora": "🎨 Disegno libero: coloro"
    };
    $("play-title").textContent = titles[state.mode];

    var board = $("board");
    board.classList.toggle("dictating", dict);
    var cells = board.querySelectorAll(".cell");
    for (var i = 0; i < cells.length; i++) {
      var r = +cells[i].dataset.r, c = +cells[i].dataset.c, k = state.grid[r].charAt(c);
      cells[i].style.background = COLORS[k].hex;
      cells[i].classList.toggle("wrong", !!state.wrong[r + "," + c]);
    }
    var rows = board.querySelectorAll(".brow[data-r]");
    for (var j = 0; j < rows.length; j++) rows[j].classList.toggle("current", dict && +rows[j].dataset.r === state.row);

    $("panel-detta").hidden = !dict;
    $("panel-colora").hidden = dict;
    if (dict) {
      $("row-num").textContent = state.row + 1;
      $("row-prev").disabled = state.row === 0;
      $("row-next").disabled = state.row === SIZE - 1;
      var showCounts = $("show-counts").checked;
      // non-breaking space: "4 rossi" never splits over two lines
      $("counts").textContent = L.describeRow(state.grid[state.row], COLORS).replace(/(\d+) /g, "$1\u00A0");
      $("counts").hidden = !showCounts;
      $("counts-hint").hidden = showCounts;
      $("back-to-draw").hidden = state.mode !== "libero-detta";
    } else {
      $("check").hidden = state.mode !== "colora";
      $("done-drawing").hidden = state.mode !== "libero-disegna";
      var sw = $("palette").querySelectorAll(".swatch");
      for (var s = 0; s < sw.length; s++) sw[s].classList.toggle("selected", sw[s].dataset.k === state.color);
    }
  }

  function moveRow(delta) {
    state.row = Math.max(0, Math.min(SIZE - 1, state.row + delta));
    render();
  }

  // ---------- palette ----------
  function buildPalette(keys) {
    var p = $("palette");
    p.innerHTML = "";
    p.classList.toggle("many", keys.length > 6);
    keys.forEach(function (k) {
      var b = document.createElement("button");
      b.className = "swatch";
      b.dataset.k = k;
      b.innerHTML = '<span class="dot" style="background:' + COLORS[k].hex + '"></span><span class="cname">' + COLORS[k].one + "</span>";
      b.addEventListener("click", function () { state.color = k; render(); });
      p.appendChild(b);
    });
  }

  // ---------- check ----------
  function check() {
    var diff = L.differences(state.grid, state.drawing.rows);
    state.wrong = {};
    var msg = $("message");
    if (diff.length === 0) {
      msg.textContent = "";
      msg.className = "message";
      render();
      $("win-text").textContent = "Il disegno è perfetto: era " + state.drawing.name + "!";
      $("win").hidden = false;
      confetti();
      return;
    }
    diff.forEach(function (p) { state.wrong[p.r + "," + p.c] = true; });
    msg.className = "message bad";
    msg.textContent = diff.length === 1
      ? "C'è 1 quadretto da sistemare: guardate la X rossa."
      : "Ci sono " + diff.length + " quadretti da sistemare: guardate le X rosse.";
    render();
  }

  function confetti() {
    var box = $("confetti");
    box.innerHTML = "";
    var cols = ["#E53935", "#FFD21F", "#2E9E44", "#1E5FD0", "#FF8FB1", "#FF8C1A"];
    for (var i = 0; i < 80; i++) {
      var p = document.createElement("i");
      p.style.left = Math.random() * 100 + "vw";
      p.style.background = cols[i % cols.length];
      p.style.animationDelay = Math.random() * 0.8 + "s";
      p.style.animationDuration = 2 + Math.random() * 1.5 + "s";
      box.appendChild(p);
    }
    setTimeout(function () { box.innerHTML = ""; }, 4500);
  }

  // ---------- wiring ----------
  buildBoard();
  $("board").addEventListener("click", onBoardClick);
  $("role-detta").addEventListener("click", function () { chooseRole("detta"); });
  $("role-colora").addEventListener("click", function () { chooseRole("colora"); });
  document.querySelectorAll(".back").forEach(function (b) {
    b.addEventListener("click", function () { show(b.dataset.go); });
  });
  $("row-prev").addEventListener("click", function () { moveRow(-1); });
  $("row-next").addEventListener("click", function () { moveRow(1); });
  $("show-counts").addEventListener("change", render);
  $("check").addEventListener("click", check);
  $("win-close").addEventListener("click", function () { $("win").hidden = true; });
  $("clear").addEventListener("click", function () { $("confirm").hidden = false; });
  $("confirm-no").addEventListener("click", function () { $("confirm").hidden = true; });
  $("confirm-yes").addEventListener("click", function () {
    $("confirm").hidden = true;
    state.grid = L.emptyGrid();
    state.wrong = {};
    $("message").textContent = "";
    save();
    render();
  });
  $("done-drawing").addEventListener("click", function () {
    if (L.isEmpty(state.grid)) {
      $("message").className = "message bad";
      $("message").textContent = "Prima colora qualche quadretto!";
      return;
    }
    state.mode = "libero-detta";
    state.row = 0;
    render();
  });
  $("back-to-draw").addEventListener("click", function () {
    state.mode = "libero-disegna";
    $("message").textContent = "";
    render();
  });
  // keyboard for the dictating child: arrow up/down change row
  document.addEventListener("keydown", function (e) {
    if ($("play").hidden || !isDictating()) return;
    if (e.key === "ArrowDown") { moveRow(1); e.preventDefault(); }
    if (e.key === "ArrowUp") { moveRow(-1); e.preventDefault(); }
  });
})();
