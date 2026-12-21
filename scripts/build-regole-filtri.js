#!/usr/bin/env node
// 0.45.0 (richiesta di DaDo, 17.12.2026): aggiunge a data/settori-regole.json i campi che servono a filtrare e ordinare le regole.
//  - ordine: posizione del testo nelle Normative di pesca 2026 (data/normative-pesca-ti.txt) = ordine dei capitoli del libretto;
//  - orari: orario d'inizio e di fine per mese, ricopiato dal testo citato (Tresa: da marzo a ottobre quelli dell'art. 4 cpv. 1);
//  - estiva_testo/estiva_art: la frase ufficiale sull'ora estiva che sposta gli orari di un'ora;
//  - vale: per quali acque vale una regola che dipende dai 1200 m (art. 2 cpv. 1 lett. b, c, e);
//  - tecniche: regole che riguardano solo alcune tecniche (stesse citazioni di data/tecniche-pesca.json);
//  - specie: regole che riguardano solo un pesce (0.46.0: il temolo).
// Un test confronta tutti i campi con i testi ufficiali. Uso: node scripts/build-regole-filtri.js
"use strict";
const fs = require("fs"), path = require("path");
const F = path.join(__dirname, "..", "data", "settori-regole.json");
const R = JSON.parse(fs.readFileSync(F, "utf8"));
const N = s => s.replace(/[’‘]/g, "'").replace(/[-­]\s*\n\s*/g, "").replace(/\s+/g, " ");
const src = N(fs.readFileSync(path.join(__dirname, "..", "data", "normative-pesca-ti.txt"), "utf8")).replace(/ \d (?=[A-Z])/g, " ");

const ART4 = { 3: ["06.00", "19.00"], 4: ["05.00", "20.00"], 5: ["04.00", "21.00"], 6: ["04.00", "21.00"], 7: ["04.00", "21.00"], 8: ["04.30", "20.30"], 9: ["05.30", "19.00"], 10: ["06.30", "18.30"], 11: ["08.00", "17.00"] };
const LAGHI = { 1: ["7.00", "18.00"], 2: ["6.00", "19.00"], 3: ["6.00", "20.00"], 4: ["5.00", "20.30"], 5: ["4.00", "21.00"], 6: ["4.00", "21.15"], 7: ["4.00", "21.15"], 8: ["4.00", "21.15"], 9: ["5.00", "20.30"], 10: ["6.00", "19.00"], 11: ["6.00", "18.00"], 12: ["7.00", "18.00"] };
const TRESA = { 1: ["08.00", "17.00"], 2: ["08.00", "17.00"], 11: ["08.00", "17.00"], 12: ["08.00", "17.00"] };
for (const m of [3, 4, 5, 6, 7, 8, 9, 10]) TRESA[m] = ART4[m];
const EST4 = { estiva_art: "Art. 4 cpv. 2 RALCSP", estiva_testo: "Durante il periodo in cui vige l’ora estiva (*) i summenzionati orari, d'inizio e termine di pesca, sono posticipati di un’ora." };
const ESTL = { estiva_art: "Allegati 1 e 2 RALCSP, Art. 2, nota", estiva_testo: "Durante il periodo in cui vige l‘ora estiva (*) gli orari indicati sono posticipati di un‘ora." };
const ESTT = { estiva_art: "Allegato 3 RALCSP, Art. 3 cpv. 3", estiva_testo: "Durante il periodo in cui vige l'ora estiva, gli orari indicati sono posticipati di un'ora." };

const P = R.principali, per = (L, t) => { const r = L.find(x => x.titolo === t); if (!r) throw new Error("manca: " + t); return r; };
Object.assign(per(P.corsi, "Orari"), { orari: ART4 }, EST4);
Object.assign(per(P.laghi_alpini, "Orari"), { orari: ART4 }, EST4);
Object.assign(per(P.verbano_ceresio, "Orari con barca, bilancino e traina"), { orari: LAGHI }, ESTL);
Object.assign(per(P.tresa, "Orari"), { orari: TRESA }, ESTT);
per(P.corsi, "Ora estiva").estiva_di = true;
per(P.corsi, "Affluenti dei laghi alpini sopra i 1200 m").vale = "affluenti_1200";
per(P.laghi_alpini, "Quando si pesca sotto i 1200 m").vale = "lago_sotto_1200";
per(P.laghi_alpini, "Quando si pesca sopra i 1200 m").vale = "lago_sopra_1200";
per(P.corsi, "Pesciolino vivo vietato").tecniche = ["pesciolino"];
per(P.laghi_alpini, "Pesciolino vivo solo con ostacoli sommersi").tecniche = ["pesciolino"];
per(P.laghi_alpini, "Cane dal 1° luglio").tecniche = ["traina"];
per(P.verbano_ceresio, "Traina: massimo 25 esche per barca").tecniche = ["traina"];
per(P.tresa, "Pesca notturna solo a Ponte Tresa").tecniche = ["notte"];
per(R.speciali_acque, "Fondo con moschette o camole vietato dal 15 marzo al 31 maggio").tecniche = ["fondo", "mosca", "moschette"];
per(R.speciali_acque, "Da giugno, al massimo tre fili laterali").tecniche = ["fondo", "mosca", "moschette"];
// 0.46.0 (scelta di DaDo): regole che riguardano solo il temolo. «Solo pesca di superficie con tre moschette» resta per tutti: vieta ogni altra pesca.
per(R.speciali_acque, "Temolo: solo patente D3, ottobre e novembre").specie = ["temolo"];
per(R.speciali_acque, "Temolo: al massimo 2 al giorno e 10 a stagione").specie = ["temolo"];

const tutte = [...Object.values(P).flat(), ...R.speciali_settori, ...R.speciali_acque, ...R.speciali_laghi];
for (const r of tutte) { const i = src.indexOf(N(r.testo)); if (i < 0) throw new Error("testo non trovato: " + r.titolo); r.ordine = i; }

// Stesso formato del file: una regola per riga.
const fmt = v => Array.isArray(v) ? "[" + v.map(fmt).join(", ") + "]" : v && typeof v === "object" ? "{ " + Object.entries(v).map(([k, x]) => JSON.stringify(k) + ": " + fmt(x)).join(", ") + " }" : JSON.stringify(v);
const riga = o => fmt(o);
const lista = (L, ind) => "[\n" + L.map(o => ind + "  " + riga(o)).join(",\n") + "\n" + ind + "]";
let out = "{\n";
const k = Object.keys(R);
k.forEach((key, i) => {
  const v = R[key], fine = i < k.length - 1 ? ",\n" : "\n";
  if (key === "principali") out += '  "principali": {\n' + Object.keys(v).map(g => '    ' + JSON.stringify(g) + ": " + lista(v[g], "    ")).join(",\n") + "\n  }" + fine;
  else if (Array.isArray(v)) out += "  " + JSON.stringify(key) + ": " + lista(v, "  ") + fine;
  else out += "  " + JSON.stringify(key) + ": " + JSON.stringify(v) + fine;
});
out += "}\n";
JSON.parse(out);
fs.writeFileSync(F, out);
console.log("ok:", tutte.length, "regole");
