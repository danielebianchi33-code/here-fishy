#!/usr/bin/env node
// Pesci dei laghi Verbano e Ceresio (scelta di DaDo del 17.12.2026: «Banca nazionale più liste laghi»).
// Legge solo i testi ufficiali estratti in data/ (fonti e SHA-256 in data/pesci-laghi.fonte.txt) e scrive data/pesci-laghi.json.
// - Ceresio: Tabella 3.1 dello «Studio della fauna ittica del lago Ceresio 2020» (Ufficio della caccia e della pesca),
//   colonne «Projet Lac 2011» e «Campagna 2020». La posizione delle colonne si legge dall'intestazione; i totali vengono
//   confrontati con la riga «Specie TOTALI» della tabella, altrimenti lo script si ferma. I gamberi non sono pesci: esclusi.
// - Verbano e Ceresio: specie nominate con un pescato 2024 nella «Statistica sul pescato 2024»; ogni specie ha la sua citazione
//   parola per parola, controllata nel testo (spazi e a capo uniti).
// Nessun nome inventato: i nomi italiani sono quelli dei documenti.
const fs = require("fs"), path = require("path");
const D = path.join(__dirname, "..", "data"), OUT = process.env.OUT || path.join(D, "pesci-laghi.json");
const CER = fs.readFileSync(path.join(D, "fauna-ittica-ceresio-2020.txt"), "utf8");
const STA = fs.readFileSync(path.join(D, "statistica-pesca-2024.txt"), "utf8");
const LR = fs.readFileSync(path.join(D, "lista-rossa-pesci-2022.txt"), "utf8");
const REG = fs.readFileSync(path.join(D, "regolamento-pesca-923.110.txt"), "utf8");
const URL_LR = "https://www.bafu.admin.ch/dam/it/sd-web/80BC52VzcO4p/rote_liste_der_gefaehrdetenartenderschweizfischeundrundmaeuler.pdf";
const piatto = s => s.replace(/\s+/g, " ");
const URL_CER = "https://www4.ti.ch/fileadmin/DT/temi/pesca/rapporti/RapportoLagoCeresio_11agosto2023.pdf";
const URL_STA = "https://www4.ti.ch/fileadmin/DT/temi/pesca/rapporti/Statistica_pesca_2024.pdf";

function tabellaCeresio() {
  const L = CER.split("\n"), i = L.findIndex(l => /Specie \(indigene sottolineate\)/.test(l) && /Pavesi/.test(l));
  if (i < 0) throw new Error("Tabella 3.1 non trovata");
  const H = L[i], col = ["Pavesi 1871-72", "UFAM 1991-2003", '"Atlas Pisces" CSCF', "Projet Lac 2011", "Campagna 2020"].map(t => {
    const a = H.indexOf(t); if (a < 0) throw new Error("Colonna mancante: " + t); return a + t.length / 2; });
  const righe = [];
  for (const l of L.slice(i + 1)) {
    if (/^Specie INDIGENE/.test(l)) break;
    if (!l.trim()) continue;
    const m = l.match(/^(\S.*?)\s{2,}(\S+(?: \S+)*?)(?=\s{2,}|\s*$)/); if (!m) throw new Error("Riga non letta: " + l);
    const v = Array(5).fill(null);
    for (const x of l.slice(m[0].length).matchAll(/(1|\?)(?=\s|$)/g)) {
      const p = m[0].length + x.index; let k = 0; col.forEach((c, j) => { if (Math.abs(c - p) < Math.abs(col[k] - p)) k = j; });
      v[k] = x[1] === "1" ? true : "?";
    }
    righe.push({ it: m[1].trim(), lat: m[2].trim(), riga: l.trimEnd(), v });
  }
  const tot = L.find(l => /^Specie TOTALI/.test(l)).trim().split(/\s+/).slice(2).map(Number);
  for (const k of [3, 4]) { const n = righe.filter(r => r.v[k] === true).length; /* i «?» non entrano nei totali della tabella */ if (n !== tot[k]) throw new Error(`Colonna ${k}: ${n} specie, la tabella dice ${tot[k]}`); }
  return righe;
}
// Nomi italiani della Lista Rossa UFAM 2022 (tabelle «Nome scientifico / Nome italiano»). Il nome latino può andare a capo:
// le righe senza nome italiano lo completano. Le forme della trota (Salmo trutta f. ...) restano forme, non specie.
function nomiListaRossa() {
  const L = LR.split("\n"), out = []; let ci = -1, ce = -1, cur = null;
  for (const l of L) {
    if (/^4 Interpretazione/.test(l)) break;
    if (/^Nome scientifico\s+Nome italiano/.test(l)) { ci = l.indexOf("Nome italiano"); ce = l.indexOf("Criteri UICN"); cur = null; continue; }
    if (ci < 0) continue;
    if (/^\f?Lista Rossa dei Pesci/.test(l)) { ci = -1; cur = null; continue; }
    if (!l.trim()) { cur = null; continue; }
    const lat = l.slice(0, ci).trim().replace(/^Cmv,/, ""), it = l.slice(ci, ce).trim();
    if (/^[A-Z][a-z]+( |$)/.test(lat) && it) out.push(cur = { lat, it });
    else if (cur && lat && !/^\s/.test(l)) cur.lat += " " + lat;
  }
  const nomi = {};
  for (const x of out) {
    const m = x.lat.match(/^(\S+ \S+)\s*\(?(f\. [a-z]+)\)?$/), sp = m ? m[1] : x.lat;
    if (/ spp?\.?$/.test(sp)) continue;
    const n = nomi[sp] || (nomi[sp] = {});
    if (m) (n.forme || (n.forme = [])).push({ forma: m[2], it: x.it }); else n.it = x.it;
  }
  if (Object.keys(nomi).length < 60) throw new Error("Lista Rossa: troppo pochi nomi letti (" + Object.keys(nomi).length + ")");
  return nomi;
}
// «Siluro e altre specie esotiche» (scelta di DaDo, 17.12.2026: «cerca nella lista del Cantone»): le specie esotiche sono quelle
// della nota del regolamento (RL 923.110, allegati di Verbano e Ceresio) che chiede di uccidere tutti gli esemplari catturati.
function esotiche() {
  const t = piatto(REG), m = t.match(/\(\d\) (Tutti gli esemplari di (siluro, .*?) devono essere uccisi al momento della cattura\.)/);
  if (!m) throw new Error("Nota delle specie esotiche non trovata nel regolamento");
  const nomi = m[2].split(/, | e /).map(x => x.trim().replace(/,$/, "")).filter(Boolean);
  if (nomi.length < 10) throw new Error("Nota delle specie esotiche: troppo pochi nomi");
  return { nomi, cit: m[1], fonte: "Regolamento di applicazione della legge cantonale sulla pesca (RL 923.110), allegati di Verbano e Ceresio" };
}
// Specie del pescato 2024: nome come nel testo e citazione parola per parola.
const STAT = {
  Verbano: [
    ["luccio", "permane il luccio (1'437 kg, +2% rispetto al triennio precedente)"],
    ["pesce persico", "seguono pesce persico (784 kg, -3%)"],
    ["trota", "trota (328 kg, -23%)"],
    ["agone", "agone (322kg, -35%)"],
    ["siluro", "siluro (322kg, -17%)"],
    ["coregone", "coregone (302 kg, -35%)"],
    ["lucioperca", "un pescato di lucioperca in leggero calo"],
    ["acerina", "le catture con la lenza di acerina (censita dal 2018) risultano ancora aneddotiche e oggetto di forti fluttuazioni da un anno all’altro (3kg nel 2024)"],
    ["gardon", "gardon (3'132 kg, -20%)"],
  ],
  Ceresio: [
    ["pesce persico", "pesce persico (5'892 kg, -13% rispetto al triennio precedente)"],
    ["lucioperca", "lucioperca (1'734 kg, -16%)"],
    ["siluro", "(256 kg nel 2024, +34% rispetto al triennio precedente)"],
    ["gardon", "il gardon rappresenta la frazione più importante (4'550 kg, -3%)"],
    ["coregone", "i coregoni (2'215 kg, +15%)"],
  ],
};
function main() {
  const T = tabellaCeresio(), sta = piatto(STA);
  for (const [lago, L] of Object.entries(STAT)) for (const [, c] of L) if (!sta.includes(c)) throw new Error(`${lago}: citazione non trovata: ${c}`);
  const dalla = k => T.filter(r => r.v[k]).map(r => ({ it: r.it, lat: r.lat, incerta: r.v[k] === "?" || undefined }));
  const stat = lago => ({ id: "statistica-2024", titolo: "Statistica sul pescato nelle acque del Canton Ticino, anno 2024", url: URL_STA, anno: 2024,
    cosa: "Specie con un pescato nel 2024, con la lenza o con le reti (solo territorio svizzero)", specie: STAT[lago].map(([it, cit]) => ({ it, cit })) });
  const out = {
    titolo: "Pesci dei laghi Verbano e Ceresio da documenti del Cantone Ticino",
    avviso: "Specie catturate durante i campionamenti o dai pescatori negli anni indicati: dicono che il pesce c'era, non quanti ce ne sono oggi né dove si trovano nel lago.",
    generato_da: "scripts/build-pesci-laghi.js",
    laghi: {
      Verbano: { fonti: [stat("Verbano")] },
      Ceresio: { fonti: [
        { id: "campagna-2020", titolo: "Studio della fauna ittica del lago Ceresio 2020 (Ufficio della caccia e della pesca, 2023), Tabella 3.1", url: URL_CER, anno: 2020,
          cosa: "Specie catturate nel campionamento standardizzato del 2020", specie: dalla(4) },
        { id: "projet-lac-2011", titolo: "Projet Lac 2011, come riportato nella Tabella 3.1 dello stesso studio", url: URL_CER, anno: 2011,
          cosa: "Specie catturate nel campionamento standardizzato del 2011", specie: dalla(3) },
        stat("Ceresio"),
      ] },
    },
    // Nomi italiani: prima la Lista Rossa UFAM 2022, poi la Tabella 3.1 del Ceresio per le specie che la Lista Rossa non valuta
    // (per esempio quelle introdotte). Solo nomi latini di una specie precisa (non «sp.»).
    nomi: Object.assign(
      Object.fromEntries(T.filter(r => !/\ssp\.?$/.test(r.lat)).map(r => [r.lat, { it: r.it, fonte: "ceresio" }])),
      Object.fromEntries(Object.entries(nomiListaRossa()).map(([k, v]) => [k, { ...v, fonte: "lista-rossa" }]))),
    gruppi: { "siluro e altre specie esotiche": esotiche() },
    fonti_nomi: { "lista-rossa": { titolo: "Lista Rossa dei Pesci e Ciclostomi, UFAM/CSCF 2022", url: URL_LR }, ceresio: { titolo: "Studio della fauna ittica del lago Ceresio 2020, Tabella 3.1", url: URL_CER } },
  };
  fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + "\n");
  console.log(`Scritto ${OUT}: Ceresio 2020 ${out.laghi.Ceresio.fonti[0].specie.length}, 2011 ${out.laghi.Ceresio.fonti[1].specie.length}, nomi ${Object.keys(out.nomi).length}.`);
}
main();
