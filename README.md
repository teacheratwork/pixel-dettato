# Pixel di Natale — pixel art dettata a coppie

Web app per l'incontro 11 (18/12/2026) del corso di coding alla primaria N. S. della Neve.
Uno **detta**, l'altro **colora**: ognuno apre la stessa pagina sul proprio PC, sceglie il ruolo e lo **stesso numero** di disegno.

**Indirizzo:** https://tinyurl.com/neve-pixel → https://teacheratwork.github.io/pixel-dettato/
**Senza internet:** copiare la cartella `docs/` su una chiavetta e aprire `index.html` (funziona anche da file, provato).

## Come funziona
- **Detto** — vede il disegno intero e il suo nome, senza aiuti: la strategia per dettarlo (righe, colonne, coordinate…) la sceglie il bambino.
- **Griglia** — colonne con le lettere A–J, righe con i numeri 1–10, stesso carattere: ogni quadretto ha un nome come «A3».
- **Coloro** — griglia vuota con i soli colori del disegno; clic = colora, clic con lo stesso colore = cancella, clic con un altro colore = sostituisce. **✅ Controlla** segna con una X rossa i quadretti sbagliati; se è tutto giusto: «Bravissimi!», coriandoli e il nome del disegno (prima resta nascosto).
- **Disegno libero** — chi detta disegna prima il suo (12 colori), poi «Ora lo detto!»; chi colora ha la griglia libera, senza controllo: alla fine si confrontano gli schermi.
- Il lavoro si salva nel browser del PC: se la pagina si ricarica non si perde nulla. «Cancella tutto» chiede conferma.

## Disegni
1 stella ★ · 2 albero di Natale ★ · 3 regalo ★★ · 4 campanella ★★ · 5 pupazzo di neve ★★★ · 6 Bit con il cappello di Natale ★★★
(si modificano in `docs/drawings.js`: 10 righe di 10 lettere, `.` = bianco).

## Prove
- `node tests/unit.test.js` — logica e disegni.
- `node tests/e2e.js` (via server locale), `node tests/e2e.js file` (da file) o `node tests/e2e.js <url>` (online): Edge headless con clic veri del mouse, colora tutti e 6 i disegni, errori e correzioni, ricarica, dettatura di tutte le 60 righe, disegno libero, 5 dimensioni di schermo, nessun errore in console né richiesta esterna. Schermate in `tests/shots/`.
