/* Drawings and colours for "Pixel di Natale".
 *
 * Every drawing is a 10x10 grid: 10 strings of 10 characters, top row first.
 * "." is an empty (white) square, every other letter is a key of COLORS.
 * Loaded as a classic script (works from file:// too) and as a Node module (tests).
 */
(function (root) {
  "use strict";

  // key -> colour shown on screen, singular and plural Italian name (used for counting)
  var COLORS = {
    ".": { hex: "#FFFFFF", one: "bianco", many: "bianchi" },
    R: { hex: "#E53935", one: "rosso", many: "rossi" },
    A: { hex: "#FF8C1A", one: "arancione", many: "arancioni" },
    G: { hex: "#FFD21F", one: "giallo", many: "gialli" },
    V: { hex: "#2E9E44", one: "verde", many: "verdi" },
    T: { hex: "#2BB3A3", one: "verde acqua", many: "verde acqua" },
    Z: { hex: "#7CC8F2", one: "azzurro", many: "azzurri" },
    B: { hex: "#1E5FD0", one: "blu", many: "blu" },
    P: { hex: "#8E5BD6", one: "viola", many: "viola" },
    S: { hex: "#FF8FB1", one: "rosa", many: "rosa" },
    M: { hex: "#8B5A2B", one: "marrone", many: "marroni" },
    K: { hex: "#A7B0BA", one: "grigio", many: "grigi" },
    N: { hex: "#222222", one: "nero", many: "neri" }
  };

  // palette of the free drawing, in the order shown
  var FREE_PALETTE = ["R", "A", "G", "V", "T", "Z", "B", "P", "S", "M", "K", "N"];

  // stars = difficulty shown to the children (the name stays hidden from whoever colours)
  var DRAWINGS = [
    {
      id: "stella", name: "la stella", stars: 1,
      rows: [
        "....GG....",
        "....GG....",
        "...GGGG...",
        "GGGGGGGGGG",
        ".GGGGGGGG.",
        "..GGGGGG..",
        "..GGGGGG..",
        ".GGG..GGG.",
        ".GG....GG.",
        "GG......GG"
      ]
    },
    {
      id: "albero", name: "l'albero di Natale", stars: 1,
      rows: [
        "....GG....",
        "....VV....",
        "...VVVV...",
        "..VVVVVV..",
        "...VVVV...",
        "..VVVVVV..",
        ".VVVVVVVV.",
        "VVVVVVVVVV",
        "....MM....",
        "....MM...."
      ]
    },
    {
      id: "regalo", name: "il regalo", stars: 2,
      rows: [
        "..G....G..",
        "...G..G...",
        "....GG....",
        "RRRRGGRRRR",
        "RRRRGGRRRR",
        "GGGGGGGGGG",
        "RRRRGGRRRR",
        "RRRRGGRRRR",
        "RRRRGGRRRR",
        "RRRRGGRRRR"
      ]
    },
    {
      id: "campanella", name: "la campanella", stars: 2,
      rows: [
        "..RR..RR..",
        "...RRRR...",
        "....GG....",
        "...GGGG...",
        "...GGGG...",
        "..GGGGGG..",
        "..GGGGGG..",
        ".GGGGGGGG.",
        "GGGGGGGGGG",
        "....AA...."
      ]
    },
    {
      id: "pupazzo", name: "il pupazzo di neve", stars: 3,
      rows: [
        "ZZZNNNNZZZ",
        "ZZZNNNNZZZ",
        "ZZNNNNNNZZ",
        "ZZ......ZZ",
        "ZZ.N..N.ZZ",
        "ZZ..AA..ZZ",
        "ZRRRRRRRRZ",
        "Z........Z",
        "Z...NN...Z",
        "ZZ......ZZ"
      ]
    },
    {
      id: "bit", name: "Bit con il cappello di Natale", stars: 3,
      rows: [
        "........KK",
        ".....RRRKK",
        "...RRRRR..",
        ".KKKKKKKK.",
        ".TZZZZZZT.",
        ".TZNZZNZT.",
        ".TZZNNZZT.",
        ".TTTTTTTT.",
        "..TTTTTT..",
        "..AA..AA.."
      ]
    }
  ];

  var api = { COLORS: COLORS, FREE_PALETTE: FREE_PALETTE, DRAWINGS: DRAWINGS, SIZE: 10 };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PD_DATA = api;
})(this);
