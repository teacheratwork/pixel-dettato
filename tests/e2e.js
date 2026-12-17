// End-to-end test in a real browser (Microsoft Edge, headless) driven through the
// DevTools protocol, with real mouse clicks and key presses. No dependencies: Node >= 22
// (global WebSocket and fetch).
//
// Run:  node tests/e2e.js [url]      default: serves docs/ on http://127.0.0.1:8765/
//       node tests/e2e.js file       opens docs/index.html from disk (USB-stick fallback)
// Screenshots go to tests/shots/.
"use strict";
const { spawn } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const http = require("http");
const D = require("../docs/drawings.js");
const L = require("../docs/logic.js");

const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const DOCS = path.join(__dirname, "..", "docs");
const SHOTS = path.join(__dirname, "shots");
const PORT = 9333;

let failures = 0, passes = 0;
function ok(cond, msg) {
  if (cond) { passes++; console.log("  ok -", msg); }
  else { failures++; console.log("  FAIL -", msg); }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- tiny static server (what GitHub Pages does) ----------
function serve() {
  const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split("?")[0]);
    if (p.endsWith("/")) p += "index.html";
    const f = path.join(DOCS, p);
    if (!f.startsWith(DOCS) || !fs.existsSync(f)) { res.writeHead(404); res.end("not found"); return; }
    res.writeHead(200, { "Content-Type": types[path.extname(f)] || "application/octet-stream" });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise(r => srv.listen(8765, "127.0.0.1", () => r(srv)));
}

// ---------- CDP ----------
class Page {
  constructor(ws) {
    this.ws = ws; this.id = 0; this.pending = new Map(); this.events = [];
    ws.addEventListener("message", m => {
      const msg = JSON.parse(m.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { res, rej } = this.pending.get(msg.id); this.pending.delete(msg.id);
        msg.error ? rej(new Error(JSON.stringify(msg.error))) : res(msg.result);
      } else if (msg.method) this.events.push(msg);
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((res, rej) => this.pending.set(id, { res, rej }));
  }
  async eval(expr) {
    const r = await this.send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error("eval failed: " + expr + " -> " + JSON.stringify(r.exceptionDetails));
    return r.result.value;
  }
  async goto(url) {
    await this.send("Page.navigate", { url });
    for (let i = 0; i < 100; i++) {
      await sleep(100);
      try { if (await this.eval("document.readyState === 'complete' && !!window.PD_LOGIC")) return; } catch (e) { /* navigating */ }
    }
    throw new Error("page did not load: " + url);
  }
  // real mouse click in the middle of the element matched by the selector
  async click(sel) {
    // first *visible* match: each screen has its own «Indietro» button
    const box = await this.eval(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(sel)})]
        .find(x => !x.closest("[hidden]") && x.getBoundingClientRect().width > 0);
      if (!e) return null; e.scrollIntoView({block: "nearest"}); const r = e.getBoundingClientRect();
      return {x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height}; })()`);
    if (!box) throw new Error("no element " + sel);
    if (box.w === 0) throw new Error("element not visible " + sel);
    // the element under the pointer must be the one we want (nothing covering it)
    const hit = await this.eval(`(() => { const e = document.elementFromPoint(${box.x}, ${box.y});
      return !!e && !!e.closest(${JSON.stringify(sel)}); })()`);
    if (!hit) throw new Error("element covered or off screen: " + sel);
    for (const type of ["mouseMoved", "mousePressed", "mouseReleased"])
      await this.send("Input.dispatchMouseEvent", { type, x: box.x, y: box.y, button: "left", clickCount: 1 });
    await sleep(15);
  }
  async key(key, code) {
    for (const type of ["keyDown", "keyUp"])
      await this.send("Input.dispatchKeyEvent", { type, key, code, windowsVirtualKeyCode: { ArrowDown: 40, ArrowUp: 38 }[key] });
    await sleep(20);
  }
  async viewport(w, h) {
    await this.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await sleep(150);
  }
  async shot(name) {
    const r = await this.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(SHOTS, name + ".png"), Buffer.from(r.data, "base64"));
  }
}

// helpers reading the page state
const visible = sel => `(() => { const e = document.querySelector(${JSON.stringify(sel)});
  return !!e && !e.closest("[hidden]") && e.getBoundingClientRect().width > 0; })()`;
const gridOnScreen = `(() => { const hex = {}; Object.entries(PD_DATA.COLORS).forEach(([k, c]) => hex[c.hex.toUpperCase()] = k);
  const toHex = s => { const m = s.match(/\\d+/g).map(Number); return "#" + m.slice(0, 3).map(v => v.toString(16).padStart(2, "0")).join("").toUpperCase(); };
  const rows = [];
  for (let r = 0; r < 10; r++) { let s = "";
    for (let c = 0; c < 10; c++) s += hex[toHex(getComputedStyle(document.querySelector('.cell[data-r="' + r + '"][data-c="' + c + '"]')).backgroundColor)] || "?";
    rows.push(s); }
  return rows; })()`;
const cellSel = (r, c) => `.cell[data-r="${r}"][data-c="${c}"]`;

// colour a whole drawing the way a child does: pick a colour, click each square
async function colourDrawing(page, rows) {
  const keys = L.usedColors(rows, D.FREE_PALETTE);
  for (const k of keys) {
    await page.click(`.swatch[data-k="${k}"]`);
    for (let r = 0; r < 10; r++) for (let c = 0; c < 10; c++)
      if (rows[r][c] === k) await page.click(cellSel(r, c));
  }
}

async function main() {
  const arg = process.argv[2];
  let srv = null, base;
  if (arg === "file") base = "file:///" + path.join(DOCS, "index.html").replace(/\\/g, "/");
  else if (arg) base = arg;
  else { srv = await serve(); base = "http://127.0.0.1:8765/"; }
  fs.mkdirSync(SHOTS, { recursive: true });
  console.log("Testing", base);

  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "pd-edge-"));
  const edge = spawn(EDGE, ["--headless=new", "--disable-gpu", `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${profile}`, "--no-first-run", "about:blank"], { stdio: "ignore" });
  let targets;
  for (let i = 0; i < 50; i++) {
    await sleep(200);
    try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); if (targets.find(t => t.type === "page")) break; } catch (e) { /* starting */ }
  }
  const target = targets.find(t => t.type === "page");
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener("open", r));
  const page = new Page(ws);
  await page.send("Runtime.enable");
  await page.send("Page.enable");
  await page.send("Network.enable");
  await page.send("Log.enable");

  try {
    // ===== 1. home and choice, school-PC screen =====
    console.log("\n1. Home and choice (1366x768)");
    await page.viewport(1366, 768);
    await page.goto(base);
    await page.eval("localStorage.clear()");
    await page.goto(base);
    ok(await page.eval(visible("#role-detta")) && await page.eval(visible("#role-colora")), "two role buttons visible");
    ok(await page.eval("document.querySelector('.hero-bit').naturalWidth > 0"), "Bit with the hat is loaded");
    await page.shot("01-home-1366");
    await page.click("#role-colora");
    ok(await page.eval(visible("#choose")), "choose screen shown");
    ok(await page.eval("document.querySelectorAll('#drawing-list .drawing').length") === 7, "6 drawings + free drawing");
    const chooseText = (await page.eval("document.getElementById('choose').innerText")).toLowerCase();
    ok(!D.DRAWINGS.some(d => chooseText.includes(d.id)), "drawing names are not revealed to the colouring child");
    await page.shot("02-choose-1366");

    // ===== 2. colouring drawing 1 =====
    console.log("\n2. Colouring drawing 1");
    await page.click("#drawing-1");
    ok(await page.eval(visible("#board")) && await page.eval(visible("#check")), "board and Controlla visible");
    ok(!(await page.eval("document.getElementById('play-title').innerText")).toLowerCase().includes("stella"), "title does not reveal the name");
    ok(await page.eval("document.querySelectorAll('.swatch').length") === 1, "only the drawing's colours in the palette (stella: 1)");
    ok(await page.eval("document.querySelector('.swatch').classList.contains('selected')"), "first colour preselected");
    ok(await page.eval("document.documentElement.scrollHeight <= innerHeight + 1"), "no vertical scrolling at 1366x768");
    await page.click("#check");
    const yellow = D.DRAWINGS[0].rows.join("").replace(/\./g, "").length;
    ok((await page.eval("document.getElementById('message').innerText")).includes(String(yellow)), `empty grid: ${yellow} squares to fix`);
    ok(await page.eval("document.querySelectorAll('.cell.wrong').length") === yellow, "red X on every missing square");
    await page.shot("03-check-empty");
    await page.click(cellSel(0, 4));
    ok(await page.eval("document.querySelectorAll('.cell.wrong').length") === yellow - 1, "clicking a marked square removes its X");

    // toggle rule with the mouse
    await page.click(cellSel(0, 0));
    ok((await page.eval(gridOnScreen))[0][0] === "G", "click paints");
    await page.click(cellSel(0, 0));
    ok((await page.eval(gridOnScreen))[0][0] === ".", "second click with the same colour erases");
    await page.click(cellSel(0, 4)); // erase the one painted above: back to empty
    ok(L.isEmpty(await page.eval(gridOnScreen)), "grid empty again");

    await colourDrawing(page, D.DRAWINGS[0].rows);
    ok(JSON.stringify(await page.eval(gridOnScreen)) === JSON.stringify(D.DRAWINGS[0].rows), "screen matches the model");
    await page.shot("04-stella-coloured");
    await page.click("#check");
    ok(await page.eval(visible("#win")), "success window shown");
    ok((await page.eval("document.getElementById('win-text').innerText")).includes("stella"), "success reveals the name");
    await sleep(300);
    await page.shot("05-win");
    await page.click("#win-close");
    ok(!(await page.eval(visible("#win"))), "success window closes");

    // ===== 3. saving and reload =====
    console.log("\n3. Reload keeps the work, Cancella tutto");
    await page.goto(base);
    await page.click("#role-colora");
    await page.click("#drawing-1");
    ok(JSON.stringify(await page.eval(gridOnScreen)) === JSON.stringify(D.DRAWINGS[0].rows), "after reload the drawing is still there");
    await page.click("#clear");
    ok(await page.eval(visible("#confirm")), "confirm window");
    await page.click("#confirm-no");
    ok(!L.isEmpty(await page.eval(gridOnScreen)), "«No» keeps the drawing");
    await page.click("#clear");
    await page.click("#confirm-yes");
    ok(L.isEmpty(await page.eval(gridOnScreen)), "«Sì, cancella» empties the grid");
    await page.goto(base);
    await page.click("#role-colora");
    await page.click("#drawing-1");
    ok(L.isEmpty(await page.eval(gridOnScreen)), "the cleared grid stays cleared after reload");
    // corrupted storage must not break the app
    await page.eval(`localStorage.setItem("pixel-dettato:v1:colora:albero", "{broken")`);
    await page.click(".back");
    await page.click("#drawing-2");
    ok(L.isEmpty(await page.eval(gridOnScreen)), "unreadable saved data -> empty grid, no crash");

    // ===== 4. one mistake, then fixed; overwrite with another colour =====
    console.log("\n4. Mistakes and overwrite (drawing 6, many colours)");
    await page.click(".back");
    await page.click("#drawing-6");
    const bitRows = D.DRAWINGS[5].rows;
    ok(await page.eval("document.querySelectorAll('.swatch').length") === L.usedColors(bitRows, D.FREE_PALETTE).length, "palette = colours of Bit");
    await colourDrawing(page, bitRows);
    await page.click('.swatch[data-k="R"]');
    await page.click(cellSel(4, 1));                       // T square painted red: overwrite
    ok((await page.eval(gridOnScreen))[4][1] === "R", "another colour overwrites");
    await page.click("#check");
    ok((await page.eval("document.getElementById('message').innerText")).startsWith("C'è 1 quadretto"), "one mistake reported");
    ok(await page.eval(`document.querySelector('${cellSel(4, 1)}').classList.contains('wrong')`), "X on the wrong square");
    await page.shot("06-one-mistake");
    await page.click('.swatch[data-k="T"]');
    await page.click(cellSel(4, 1));
    await page.click("#check");
    ok(await page.eval(visible("#win")), "fixed -> success");
    await page.click("#win-close");

    // ===== 5. all drawings can be completed =====
    console.log("\n5. Every drawing, coloured with clicks, is accepted");
    for (let i = 1; i <= 5; i++) {
      await page.click(".back");
      await page.click(`#drawing-${i}`);
      if (!L.isEmpty(await page.eval(gridOnScreen))) { await page.click("#clear"); await page.click("#confirm-yes"); }
      await colourDrawing(page, D.DRAWINGS[i - 1].rows);
      await page.click("#check");
      ok(await page.eval(visible("#win")), `drawing ${i} (${D.DRAWINGS[i - 1].id}) completed`);
      await page.click("#win-close");
    }

    // ===== 6. dictating =====
    console.log("\n6. Dictating");
    await page.click(".back");
    await page.click(".back");
    await page.click("#role-detta");
    await page.click("#drawing-3");
    const regalo = D.DRAWINGS[2].rows;
    ok((await page.eval("document.getElementById('play-title').innerText")).includes("regalo"), "dictating child sees the name");
    ok(JSON.stringify(await page.eval(gridOnScreen)) === JSON.stringify(regalo), "dictating child sees the drawing");
    ok(!(await page.eval(visible("#counts"))), "counts hidden by default");
    ok(await page.eval("document.getElementById('row-num').innerText") === "1", "starts at row 1");
    ok(await page.eval("document.getElementById('row-prev').disabled"), "«previous» disabled on row 1");
    ok(await page.eval("document.querySelector('.brow.current').dataset.r") === "0", "row 1 highlighted");
    await page.shot("07-dictate-row1");
    await page.click("#show-counts");
    ok(await page.eval(visible("#counts")), "counts shown after ticking");
    ok(await page.eval("document.getElementById('counts').innerText.replace(/\\u00A0/g, ' ')") === L.describeRow(regalo[0], D.COLORS), "row 1 counts: " + L.describeRow(regalo[0], D.COLORS));
    await page.click("#row-next");
    ok(await page.eval("document.getElementById('row-num').innerText") === "2", "▼ goes to row 2");
    await page.key("ArrowDown", "ArrowDown");
    ok(await page.eval("document.getElementById('row-num').innerText") === "3", "arrow key down goes to row 3");
    await page.key("ArrowUp", "ArrowUp");
    ok(await page.eval("document.getElementById('row-num').innerText") === "2", "arrow key up goes back to row 2");
    await page.click(cellSel(7, 3));
    ok(await page.eval("document.getElementById('row-num').innerText") === "8", "clicking a square picks its row");
    ok(JSON.stringify(await page.eval(gridOnScreen)) === JSON.stringify(regalo), "clicks do not change the model");
    ok(await page.eval("document.getElementById('counts').innerText.replace(/\\u00A0/g, ' ')") === L.describeRow(regalo[7], D.COLORS), "row 8 counts");
    for (let i = 0; i < 5; i++) await page.click("#row-next").catch(() => {});
    ok(await page.eval("document.getElementById('row-num').innerText") === "10", "stops at row 10");
    ok(await page.eval("document.getElementById('row-next').disabled"), "«next» disabled on row 10");
    ok(await page.eval("document.documentElement.scrollHeight <= innerHeight + 1"), "no vertical scrolling while dictating");
    await page.shot("08-dictate-counts");
    // every row of every drawing produces a description
    // every row of every drawing, as the app shows it while dictating
    let allRows = true;
    for (let i = 1; i <= 6; i++) {
      await page.click(".back");
      await page.click(`#drawing-${i}`);
      for (let r = 0; r < 10; r++) {
        await page.click(cellSel(r, 0));
        if (await page.eval("document.getElementById('counts').innerText.replace(/\\u00A0/g, ' ')") !== L.describeRow(D.DRAWINGS[i - 1].rows[r], D.COLORS)) allRows = false;
      }
    }
    ok(allRows, "counts correct on all 60 rows of the 6 drawings");

    // ===== 7. free drawing =====
    console.log("\n7. Free drawing");
    await page.click(".back");
    await page.click("#drawing-libero");
    ok(await page.eval("document.querySelectorAll('.swatch').length") === 12, "12 colours");
    ok(!(await page.eval(visible("#check"))), "no Controlla in free mode");
    await page.click("#done-drawing");
    ok((await page.eval("document.getElementById('message').innerText")).includes("Prima colora"), "cannot dictate an empty drawing");
    await page.click('.swatch[data-k="P"]');
    await page.click(cellSel(2, 2)); await page.click(cellSel(2, 3));
    await page.click('.swatch[data-k="A"]');
    await page.click(cellSel(2, 7));
    ok(await page.eval("document.documentElement.scrollHeight <= innerHeight + 1"), "free drawing (12 colours): no scrolling at 1366x768");
    await page.shot("09-free-draw");
    await page.click("#done-drawing");
    ok(await page.eval(visible("#panel-detta")), "switches to dictating own drawing");
    ok(await page.eval(visible("#back-to-draw")), "«Torna a disegnare» available");
    await page.click("#row-next"); await page.click("#row-next");
    ok(await page.eval("document.getElementById('counts').innerText.replace(/\\u00A0/g, ' ')") === "2 bianchi, 2 viola, 3 bianchi, 1 arancione, 2 bianchi", "counts of own row 3");
    await page.click("#back-to-draw");
    ok(await page.eval(visible("#palette")) && (await page.eval(gridOnScreen))[2] === "..PP...A..", "back to drawing, picture kept");
    await page.goto(base);
    await page.click("#role-detta");
    await page.click("#drawing-libero");
    ok((await page.eval(gridOnScreen))[2] === "..PP...A..", "own drawing kept after reload");
    await page.click(".back"); await page.click(".back");
    await page.click("#role-colora");
    await page.click("#drawing-libero");
    ok(L.isEmpty(await page.eval(gridOnScreen)), "free colouring has its own empty grid");
    ok(!(await page.eval(visible("#check"))) && !(await page.eval(visible("#done-drawing"))), "free colouring: no check, no «ho finito»");
    await page.click('.swatch[data-k="N"]');
    await page.click(cellSel(9, 9));
    ok((await page.eval(gridOnScreen))[9][9] === "N", "free colouring paints");

    // ===== 8. other screen sizes =====
    console.log("\n8. Screen sizes");
    for (const [w, h] of [[1920, 1080], [1280, 720], [1024, 768], [1366, 768], [800, 600]]) {
      await page.viewport(w, h);
      await page.goto(base);
      await page.click("#role-colora");
      await page.click("#drawing-6");
      const fits = await page.eval("document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth + 1");
      const cell = await page.eval("document.querySelector('.cell').getBoundingClientRect().width");
      ok(cell >= 24, `${w}x${h}: squares ${cell.toFixed(0)}px wide (>= 24)`);
      ok(fits || w < 1000, `${w}x${h}: board + panel without scrolling` + (fits ? "" : " (scrolls: accepted on a small screen)"));
      await page.click("#clear"); await page.click("#confirm-yes");
      await page.click(cellSel(9, 9));       // last square still reachable and clickable
      await page.click("#check");             // Controlla reachable
      ok((await page.eval("document.getElementById('message').innerText")).includes("quadretti da sistemare"),
         `${w}x${h}: last square and Controlla clickable`);
      await page.shot(`10-size-${w}x${h}`);
      await page.click(".back"); await page.click(".back");
      await page.click("#role-detta");
      await page.click("#drawing-6");
      await page.shot(`11-dictate-${w}x${h}`);
    }

    // ===== 9. errors and network =====
    console.log("\n9. Console and network");
    const errors = page.events.filter(e => e.method === "Runtime.exceptionThrown" ||
      (e.method === "Log.entryAdded" && e.params.entry.level === "error") ||
      (e.method === "Runtime.consoleAPICalled" && e.params.type === "error"));
    errors.forEach(e => console.log("   ", JSON.stringify(e.params).slice(0, 300)));
    ok(errors.length === 0, "no JavaScript errors in the console");
    const urls = [...new Set(page.events.filter(e => e.method === "Network.requestWillBeSent").map(e => e.params.request.url))];
    const external = urls.filter(u => !u.startsWith(base.replace(/index\.html$/, "")) && !u.startsWith("data:") && u !== "about:blank");
    external.forEach(u => console.log("    external:", u));
    ok(external.length === 0, "no requests outside the site (works offline / behind the school filter)");
    const failed = page.events.filter(e => e.method === "Network.loadingFailed" ||
      (e.method === "Network.responseReceived" && e.params.response.status >= 400));
    failed.forEach(e => console.log("   ", JSON.stringify(e.params).slice(0, 300)));
    ok(failed.length === 0, "every file loaded (no 404)");
  } catch (e) {
    failures++;
    console.log("  FAIL - exception:", e.message);
    await page.shot("zz-failure").catch(() => {});
  } finally {
    ws.close();
    edge.kill();
    if (srv) srv.close();
  }
  console.log(`\n${passes} passed, ${failures} failed`);
  process.exit(failures ? 1 : 0);
}
main();
