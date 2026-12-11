#!/usr/bin/env node
// Converte la legenda della cartina ufficiale della pesca (estratta dal PDF con pdftotext -layout) in data/settori-pesca.json.
// Nomi e sigle restano quelli della cartina; si leggono solo le due colonne della legenda (i primi caratteri di ogni riga),
// non le scritte sparse sulla carta.
const fs = require("fs"), path = require("path");
const SRC = path.join(__dirname, "..", "data", "cartina-pesca-ti.txt");
const OUT = path.join(__dirname, "..", "data", "settori-pesca.json");
const righe = fs.readFileSync(SRC, "utf8").split("\n").map(r => r.slice(0, 90));
const laghiAlpini = {}, laghi = {}, fiumi = {};
let sez = null;
for (const r of righe) {
  if (/Laghi alpini/.test(r)) sez = "alpini";
  // colonna sinistra (laghi alpini 1–70) e colonna destra (71–93, laghi, settori)
  for (const [col, txt] of [[0, r.slice(0, 46)], [1, r.slice(46)]]) {
    const t = txt.trim(); if (!t) continue;
    if (col === 1 && /^Laghi$/.test(t)) { sez = "laghi"; continue; }
    if (col === 1 && /^Settori corsi d’acqua/.test(t)) { sez = "fiumi"; continue; }
    let m = t.match(/^(\d{1,2}) (\S.*?)(?=\s{2,}|$)/);
    if (m && (col === 0 || sez === "alpini") && +m[1] >= 1 && +m[1] <= 93 && (col === 0 ? +m[1] <= 70 : +m[1] >= 71)) { laghiAlpini[m[1]] = m[2]; continue; }
    m = t.match(/^([A-Z][A-Z0-9]{0,2}) ([A-Z][^\s].*?)(?=\s{2,}|$)/);
    if (m && col === 1 && sez === "laghi") { laghi[m[1]] = m[2]; continue; }
    if (m && col === 1 && sez === "fiumi" && !/^Zone/.test(m[2])) fiumi[m[1]] = m[2];
  }
}
const n = Object.keys(laghiAlpini).length;
if (n !== 93) throw new Error("laghi alpini letti: " + n);
const out = {
  titolo: "Cartina della pesca del Cantone Ticino (ottobre 2024), allegata al libretto per la registrazione delle catture",
  fonte: "https://www4.ti.ch/fileadmin/DT/temi/pesca/documenti/Cartina_pesca_TI.pdf",
  avviso: "La cartina ha unicamente carattere indicativo per quanto riguarda i divieti di pesca. I confini precisi vanno verificati leggendo le descrizioni sul libretto di statistica.",
  laghi_alpini: laghiAlpini,
  laghi,
  settori_corsi_acqua: fiumi,
};
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log(`scritto ${OUT}: ${n} laghi alpini, ${Object.keys(laghi).length} settori laghi, ${Object.keys(fiumi).length} settori corsi d'acqua`);
