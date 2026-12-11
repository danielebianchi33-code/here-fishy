#!/usr/bin/env node
// Converte la tabella dell'art. 22 RALCSP (lunghezze minime e catture nei corsi d'acqua, laghi alpini e bacini) dalle
// Normative di pesca dell'Ufficio caccia e pesca (PDF estratto con pdftotext -layout) in data/specie-pesca.json.
// I testi restano quelli dell'opuscolo: si uniscono solo le righe spezzate dall'impaginazione.
const fs = require("fs"), path = require("path");
const SRC = path.join(__dirname, "..", "data", "normative-pesca-ti.txt");
const OUT = path.join(__dirname, "..", "data", "specie-pesca.json");
const raw = fs.readFileSync(SRC, "utf8");
const one = s => s.replace(/\s+/g, " ").trim();
const tra = (a, b, from = 0) => {
  const i = raw.indexOf(a, from); if (i < 0) throw new Error("testo non trovato: " + a);
  const j = raw.indexOf(b, i + a.length); if (j < 0) throw new Error("fine non trovata: " + b);
  return raw.slice(i + a.length, j);
};

// Art. 22 cpv. 1: una riga per specie (nome a sinistra, "cm N" o "–", nota); le righe rientrate continuano la nota.
const tab = tra("pesci che raggiungono le lunghezze minime seguenti:", "Nell’esercizio della pesca è vietato avere con sé");
const righe = [];
for (const r of tab.split("\n")) {
  if (!r.trim() || /^\s*\d+\s*$/.test(r) || /^\d\s*$/.test(r)) continue;
  if (/^\S/.test(r)) {
    const m = r.match(/^(.+?)\s+(cm \d+|–)\s*(.*)$/);
    const prev = righe[righe.length - 1];
    if (!m) { righe.push({ specie: one(r), misura: null, nota: "" }); continue; }
    if (prev && prev.misura === null) { prev.specie = one(prev.specie + " " + m[1]); prev.misura = m[2]; prev.nota = one(m[3]); continue; }
    righe.push({ specie: one(m[1]), misura: m[2], nota: one(m[3]) });
  } else if (righe.length) righe[righe.length - 1].nota = one(righe[righe.length - 1].nota + " " + r);
}
const art22 = righe.map(r => {
  const o = { specie: r.specie, misura: r.misura === "–" ? null : r.misura, nota: r.nota };
  if (/specie protetta/.test(r.nota)) o.protetta = /nei corsi d’acqua/.test(r.nota) ? "corsi" : "ovunque";
  return o;
});
// Art. 22 cpv. 3, 4, 5 e 10: catture massime (testo dell'opuscolo).
const cpv = (n, a, b) => ({ cpv: n, testo: one(tra(a, b)).replace(/^(\d+\s*)/, "") });
const catture = [
  { cpv: 3, testo: one("Nei corsi d’acqua in cui vige la misura minima di 30 cm per la trota fario" + tra("Nei corsi d’acqua in cui vige la misura minima di 30 cm per la trota fario", "\n4\n")) },
  { cpv: 4, testo: one(tra("\n4\n", "\n5 Nei bacini")) },
  { cpv: 5, testo: one("Nei bacini e laghi alpini numerati sulla cartina di riferimento, è consentita" + tra("5 Nei bacini e laghi alpini numerati sulla cartina di riferimento, è consentita", "\n6\n")) },
  { cpv: 10, testo: one("Per il temolo è consentita la cattura di un numero massimo di 2 esemplari" + tra("10 Per il temolo è consentita la cattura di un numero massimo di 2 esemplari", "\n11 ")) },
];
// Verbano e Ceresio: nota 2) della tabella delle specie (catture giornaliere).
const laghi = one(tra("2)   Ai titolari di patenti tipo D e T è consentita la cattura giornaliera di un", "3)   Tutti gli esemplari"));
const out = {
  titolo: "Normative di pesca del Cantone Ticino (Ufficio della caccia e della pesca, gennaio 2026), Art. 22 RALCSP",
  fonte: "https://www4.ti.ch/fileadmin/DT/temi/pesca/documentiApp/Normative_Pesca_TI.pdf",
  art22,
  catture,
  catture_laghi: "Ai titolari di patenti tipo D e T è consentita la cattura giornaliera di un " + laghi,
};
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log(`scritto ${OUT}: ${art22.length} righe dell'art. 22`);
