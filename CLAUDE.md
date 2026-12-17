# pixel-dettato

"Pixel di Natale": static web app for a coding class (primary school, 3rd grade,
18/12/2026): pairs of children, one dictates a 10x10 pixel drawing, the other colours it
on their own PC. The dictating view shows the whole drawing with no reading aids (no row
selection, no counts): the dictating strategy is the child's own choice (teacher's decision,
17/12). Columns are letters A-J, rows numbers 1-10, same font, so a square is "A3".
UI in Italian. Slides of the lesson: `../../scuola/progetti/coding-robotica/11-pixel-dettato/`
(its `genera-slide.py` also writes `docs/bit-cappello.svg`).

Language note: `dev/` subproject — code, comments and docs in English, except
`README.md` (Italian, for the user). Conversation stays Italian.

## Layout
```
docs/              published by GitHub Pages (branch main, folder /docs) — the whole app
  index.html       screens: home (role) -> choose (drawing) -> play; overlays
  drawings.js      colours (Italian singular/plural names) and the 6 drawings
  logic.js         pure logic (toggle rule, differences; row counts unused by the UI), tested in Node
  app.js           DOM and state; grids saved in localStorage ("pixel-dettato:v1:...")
  style.css
  404.html         redirect to the app (see Remotes: the short link needs it)
tests/unit.test.js  node, no deps
tests/e2e.js        Edge headless via DevTools protocol (Node >= 22: global WebSocket)
```
Constraints: classic scripts (no ES modules) so it also works from file:// on a USB
stick; no external requests (school network filter); no browser pop-ups (own dialog).
Drawing names are hidden from the colouring child until the check succeeds.

## Remotes
- `origin` → `forgejo:samuele/pixel-dettato.git`
- `github` → `https://github.com/teacheratwork/pixel-dettato.git` (public, Pages from /docs)
Short link: `https://tinyurl.com/neve-pixel` (TinyURL alias, not editable). It was created
with an unencoded URL and points to `.../pixel-dettato/&alias=neve-pixel`: `docs/404.html`
redirects every unknown path to the app, so the link works. Do not remove 404.html.
