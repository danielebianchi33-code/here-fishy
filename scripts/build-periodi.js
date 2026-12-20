#!/usr/bin/env node
// Converte il testo del Regolamento cantonale sulla pesca (RL 923.110, estratto dal PDF ufficiale con pdftotext -layout)
// in data/periodi-pesca.json. I testi restano quelli del regolamento: si uniscono solo le righe spezzate dall'impaginazione.
// Le date in forma leggibile dalla macchina (inizio/fine) sono ricavate dagli stessi testi, non scritte a mano.
const fs = require("fs"), path = require("path");
const SRC = path.join(__dirname, "..", "data", "regolamento-pesca-923.110.txt");
const OUT = path.join(__dirname, "..", "data", "periodi-pesca.json");
const raw = fs.readFileSync(SRC, "utf8");
const one = s => s.replace(/\s+/g, " ").trim();
const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
const ORD = { prima: 1, seconda: 2, terza: 3, ultima: -1 };
const between = (a, b, from = 0) => {
  const i = raw.indexOf(a, from); if (i < 0) throw new Error("testo non trovato: " + a);
  const j = raw.indexOf(b, i + a.length); if (j < 0) throw new Error("fine non trovata: " + b);
  return { s: raw.slice(i + a.length, j), end: j };
};
// "dal 15 marzo" | "dalla prima domenica di giugno" | "all’ultima domenica di settembre" | "alla seconda domenica di ottobre" | "al 30 aprile"
function giorno(t) {
  t = one(t).replace(/’/g, "'");
  let m = t.match(/^(?:dal|al) (\d{1,2})°? ([a-z]+)$/);
  if (m && MESI.includes(m[2])) return { g: +m[1], m: MESI.indexOf(m[2]) + 1 };
  m = t.match(/^(?:dalla|alla|all') ?(prima|seconda|terza|ultima) domenica di ([a-z]+)$/);
  if (m && MESI.includes(m[2])) return { domenica: ORD[m[1]], m: MESI.indexOf(m[2]) + 1 };
  throw new Error("data non riconosciuta: " + t);
}

// Art. 24 cpv. 1: zone e periodi di pesca.
const a24 = between("Art. 24       1La pesca è permessa nelle seguenti zone, escluse le zone di protezione, e nei periodi:", "2La pesca del temolo");
const lettere = {};
for (const m of a24.s.split(/\n\s+(?=[a-e]\) )/)) {
  const x = m.match(/^([a-e])\) ([\s\S]*)$/); if (!x) continue;
  const testo = one(x[2]).replace(/[;.]$/, "");
  const [zona, periodo] = testo.split(/:\s(?=dal)/);
  const lett = { lettera: x[1], zona: zona.replace(/:$/, ""), testo };
  if (periodo) {
    const p = periodo.match(/^(dal(?:la)? .+?) (al(?:la|l’)? ?.+?)\. /);
    if (!p) throw new Error("periodo non riconosciuto: " + periodo);
    lett.periodo = p[1] + " " + p[2]; lett.inizio = giorno(p[1]); lett.fine = giorno(p[2]);
  }
  lettere[x[1]] = lett;
}
// Art. 24 cpv. 2: temolo (patente D3).
const tem = between("2La pesca del temolo", "Limitazioni di pesca");
const temTesto = one(("La pesca del temolo" + tem.s).replace(/\n\d+ [^\n]*(\n(?!\s{3,}[–a-zA-Z])[^\n]*)*/g, "").replace(/\n\s*\d+\s*\n\s*923\.110\s*\n/g, "\n"));
const tm = temTesto.match(/dal (1° ottobre) al (30 novembre)/);
const temolo = { testo: temTesto.replace(/\s*\d+$/, ""), inizio: giorno("dal " + tm[1]), fine: giorno("al " + tm[2]), giorni: [3, 6, 0], fiumi: ["Ticino", "Moesa"] };

// Allegati 1 e 2, art. 1 cpv. 1: periodi di divieto e lunghezze minime per specie.
function tabella(inizio) {
  const i = raw.indexOf(inizio); if (i < 0) throw new Error("tabella non trovata: " + inizio);
  const j = raw.indexOf("I periodi di divieto iniziano e terminano alle ore 12.00 dei giorni indicati.", i);
  const righe = raw.slice(i, j).split("\n"), specie = [];
  let pend = "";
  for (const r of righe) {
    if (/^\s*\(\d\)/.test(r)) { pend = ""; continue; }
    const m = r.match(/^\s{4,}([A-Z][A-Za-z ]*?|esotiche)\s*(\(\d\))?\s{2,}(dal .+?\s{2,}al .+?|specie protetta|nessuno)(?:\s{2,}(.+?))?\s*$/);
    if (m) {
      const nome = one((pend ? pend + " " : "") + m[1]); pend = "";
      const per = one(m[3]), s = { specie: nome };
      if (per === "specie protetta") s.protetta = true;
      else if (per === "nessuno") s.periodo = "nessuno";
      else { const [d, a] = m[3].split(/\s{2,}/); s.periodo = one(d) + " " + one(a); s.inizio = giorno(d); s.fine = giorno(a); }
      if (m[4]) s.lunghezza_minima = one(m[4]);
      if (m[2]) s.nota = m[2];
      specie.push(s);
    } else if (/^\s{4,}Siluro e altre specie\s*$/.test(r)) pend = one(r);
  }
  return specie;
}
const verbano = tabella("Esercizio della pesca nel lago Maggiore (Verbano)");
const ceresio = tabella("Esercizio della pesca nel lago di Lugano (Ceresio)");
// Allegato 3, art. 2: fiume Tresa.
const tr = between("Disposizioni per il fiume Tresa", "Orari di pesca");
const trTesto = tr.s.slice(tr.s.indexOf("1La pesca è consentita"));
const tresaTesto = one(trTesto.replace(/(^|\s)([123])(?=[A-Z])/g, "$1"));
const tt = tresaTesto.match(/per le trote, per le quali la pesca è vietata (dal 30 settembre) (al 15 marzo)/);
const tresa = ceresio.map(s => /^Trota/.test(s.specie) ? { specie: s.specie, periodo: tt[1] + " " + tt[2], inizio: giorno(tt[1]), fine: giorno(tt[2]), ...(s.lunghezza_minima ? { lunghezza_minima: s.lunghezza_minima } : {}), nota_tresa: "Allegato 3 art. 2 cpv. 2" } : s);

const out = {
  titolo: "Regolamento di applicazione della legge cantonale sulla pesca (RL 923.110), stato 3 ottobre 2025",
  fonte: "https://m3.ti.ch/CAN/RLeggi/public/index.php/raccolta-leggi/pdfatto/atto/11581",
  avviso: "Riassunto per orientarsi: fanno stato il regolamento e le normative di pesca in vigore. Valgono anche le zone di protezione e le regole delle patenti (per es. T1).",
  ore12: "I periodi di divieto iniziano e terminano alle ore 12.00 dei giorni indicati.",
  // Ora del cambio letta dalla stessa frase (allegati 1 e 2, art. 1 cpv. 3): l'app la usa nel primo e nell'ultimo giorno di divieto.
  ora_cambio: +("I periodi di divieto iniziano e terminano alle ore 12.00 dei giorni indicati.".match(/alle ore (\d+)\.00/)[1]),
  art24: lettere,
  temolo,
  laghi: {
    Verbano: { nomi: ["lago maggiore"], fonte: "Allegato 1, art. 1", specie: verbano },
    Ceresio: { nomi: ["lago di lugano"], fonte: "Allegato 2, art. 1", specie: ceresio },
  },
  fiumi: {
    Tresa: { nomi: ["tresa"], fonte: "Allegato 3, art. 2", testo: tresaTesto, tutto_anno: true, specie: tresa },
  },
};
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log(`scritto ${OUT}: art. 24 lettere ${Object.keys(lettere).join(",")}; Verbano ${verbano.length}, Ceresio ${ceresio.length}, Tresa ${tresa.length} specie`);
