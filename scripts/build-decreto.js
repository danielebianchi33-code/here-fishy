#!/usr/bin/env node
// Converte il testo del decreto (estratto dal PDF ufficiale con pdftotext) in data/decreto-zone-protezione.json.
// I testi dei punti restano quelli del decreto: si uniscono solo le righe spezzate dall'impaginazione.
const fs = require("fs"), path = require("path");
const SRC = path.join(__dirname, "..", "data", "decreto-zone-protezione-2025-2030.txt");
const OUT = path.join(__dirname, "..", "data", "decreto-zone-protezione.json");
let t = fs.readFileSync(SRC, "utf8")
  .replace(/\f/g, "\n")
  .replace(/^\s*\d\s*$/gm, "")            // numeri di pagina
  .replace(/^923\.250\s*$/gm, "");         // intestazione di pagina
// Pagina 3: pdftotext separa i numeri "2." e "3." dal testo del punto (Art. 4 cpv. 2): li riattacca.
t = t.replace(/\n2\.\n3\.\n+Golfo di Agno:/, "\n2. Golfo di Agno:").replace(/\ndel Vecchio Vedeggio \(compresa\) per un’estensione di 100 m dalla riva\.\nCapolago:/, "\ndel Vecchio Vedeggio (compresa) per un’estensione di 100 m dalla riva.\n3. Capolago:");
const one = s => s.replace(/\s+/g, " ").trim();

// Sezioni: [articolo, capoverso, intestazione verbatim, tipo, periodo, lago]
const SEZ = [
  { art: 2, start: "Zone di protezione permanenti nei corsi d’acqua, dove la pesca è vietata:", end: "Zone di protezione permanente nei laghi", tipo: "divieto", periodo: "tutto l'anno", lago: null },
  { art: 3, cpv: 1, start: "Zone di protezione permanenti nel lago Verbano, dove la pesca è vietata:", end: "2Zone di protezione permanenti nel lago Ceresio", tipo: "divieto", periodo: "tutto l'anno", lago: "Verbano" },
  { art: 3, cpv: 2, start: "Zone di protezione permanenti nel lago Ceresio, dove la pesca è vietata:", end: "Zone di protezione temporanee nei laghi", tipo: "divieto", periodo: "tutto l'anno", lago: "Ceresio" },
  { art: 4, cpv: 1, start: "di protezione del lucioperca (1° aprile - 31 maggio):", end: "2Zone di protezione temporanee nel lago Ceresio", tipo: "divieto", periodo: "1° aprile - 31 maggio", lago: "Verbano" },
  { art: 4, cpv: 2, start: "del lucioperca (1° aprile - 31 maggio):\n1. Golfo di Lugano", end: "Zone di divieto posa reti", tipo: "divieto", periodo: "1° aprile - 31 maggio", lago: "Ceresio", keepStartTail: "1. Golfo di Lugano" },
  { art: 5, start: "professionale è vietato:", end: "Demarcazione", tipo: "reti", periodo: "tutto l'anno", lago: null },
];
const TITOLI = {
  2: "Zone di protezione permanenti nei corsi d’acqua, dove la pesca è vietata",
  "3.1": "Zone di protezione permanenti nel lago Verbano, dove la pesca è vietata",
  "3.2": "Zone di protezione permanenti nel lago Ceresio, dove la pesca è vietata",
  "4.1": "Zone di protezione temporanee nel lago Verbano, dove la pesca è vietata nel periodo di protezione del lucioperca (1° aprile - 31 maggio)",
  "4.2": "Zone di protezione temporanee nel lago Ceresio, dove la pesca è vietata nel periodo di protezione del lucioperca (1° aprile - 31 maggio)",
  5: "Zone di divieto permanente di pesca con reti, dove l’impiego di ogni strumento di pesca professionale è vietato",
};
const punti = [];
for (const s of SEZ) {
  let a = t.indexOf(s.start); if (a < 0) throw new Error("sezione non trovata: " + s.start);
  a += s.keepStartTail ? s.start.length - s.keepStartTail.length : s.start.length;
  const b = t.indexOf(s.end, a); if (b < 0) throw new Error("fine sezione non trovata: " + s.end);
  let body = t.slice(a, b).replace(/^Art\. \d+\s*$/gm, "");
  const parts = body.split(/\n(?=\d{1,2}\. )/).map(one).filter(Boolean);
  for (const p of parts) {
    const m = p.match(/^(\d{1,2})\. (.*)$/); if (!m) throw new Error("punto non riconosciuto: " + p.slice(0, 60));
    const key = s.cpv ? `${s.art}.${s.cpv}` : String(s.art);
    punti.push({ id: `art${s.art}${s.cpv ? "-cpv" + s.cpv : ""}-${m[1]}`, art: s.art, cpv: s.cpv || null, n: +m[1], sezione: TITOLI[key], tipo: s.tipo, periodo: s.periodo, lago: s.lago, testo: m[2] });
  }
}
const out = {
  titolo: "Decreto esecutivo concernente le zone di protezione pesca 2025–2030 (RL 923.250)",
  validita: "1° gennaio 2025 – 31 dicembre 2030",
  fonte: "https://m3.ti.ch/CAN/RLeggi/public/index.php/raccolta-leggi/pdfatto/atto/10543",
  avviso: "Per i limiti delle zone di protezione fanno stato le descrizioni ufficiali del decreto (art. 7). Le zone permanenti sono di regola segnalate con cartelli e/o boe, quelle temporanee non sono segnalate (art. 6).",
  punti,
};
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log(`scritto ${OUT}: ${punti.length} punti`, Object.entries(punti.reduce((o, p) => (o[p.id.replace(/-\d+$/, "")] = (o[p.id.replace(/-\d+$/, "")] || 0) + 1, o), {})));
