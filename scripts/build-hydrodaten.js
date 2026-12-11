#!/usr/bin/env node
// Legge da hydrodaten.admin.ch (UFAM) i dati delle stazioni attive del Ticino che il servizio dati UFAM non offre:
// ultimi valori di tutti i parametri (anche torbidità e ossigeno), media/massimo/minimo delle 24 ore, soglie dei
// 5 livelli di pericolo piena e previsioni di portata o livello. Scrive data/hydrodaten-ti.json.
// Scelta di DaDo (11.12.2026): usare subito anche hydrodaten; i file letti sono quelli dei grafici del sito, non un
// servizio dichiarato, quindi lo script è prudente (1 richiesta ogni DELAY_MS, User-Agent che identifica il progetto).
const fs = require("fs"), path = require("path");
const BASE = process.env.HYDRO_BASE || "https://www.hydrodaten.admin.ch";
const API = process.env.BAFU_API || "https://data.bafu.admin.ch/api";
const OUT = process.env.OUT || path.join(__dirname, "..", "data", "hydrodaten-ti.json");
const DELAY = +(process.env.DELAY_MS || 1500);
const UA = "HereFishy-data-build (+https://github.com/danielebianchi33-code/here-fishy)";
const TI = { s: 45.82, n: 46.63, w: 8.37, e: 9.18 };
const NOMI = { Abfluss: "Q", Wasserstand: "W", Temperatur: "WT", Sauerstoff: "O2", "Trübung": "NTU" };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url, json) {
  const r = await fetch(url, { headers: { "User-Agent": UA, Accept: json ? "application/json" : "text/html" } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return json ? r.json() : r.text();
}
const testo = h => h.replace(/<(script|style)[\s\S]*?<\/\1>/g, "").replace(/<[^>]+>/g, "\n")
  .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, " ")
  .split("\n").map(s => s.trim()).filter(Boolean);
const num = s => { const v = parseFloat(String(s).replace(/'/g, "")); return isFinite(v) ? v : null; };

// Pagina della stazione: tabella dei valori e soglie di pericolo.
function pagina(html) {
  const L = testo(html), i = L.indexOf("Letzter Messwert");
  if (i < 0) return null;
  const par = [];
  for (let k = i - 2; k >= 0 && NOMI[L[k]] && !NOMI[L[k + 1]]; k -= 2) par.unshift({ p: NOMI[L[k]], nome: L[k], unita: L[k + 1] });
  const out = { ora: L[i + 1], parametri: [] };
  const riga = lab => { const j = L.indexOf(lab, i); return j < 0 ? [] : L.slice(j + 1, j + 1 + par.length).map(num); };
  const ult = L.slice(i + 2, i + 2 + par.length).map(num), med = riga("Mittelwert 24h"), max = riga("Maximum 24h"), min = riga("Minimum 24h");
  par.forEach((x, k) => out.parametri.push({ ...x, ultimo: ult[k], media24: med[k] ?? null, max24: max[k] ?? null, min24: min[k] ?? null }));
  const g = L.indexOf("Gefahrenstufen", i);
  const fine = L.findIndex((l, k) => k > g && /^Die 5 Gefahrenstufen/.test(l));
  if (g > 0 && fine > g) {
    const lab = L[g + 1], m = lab.match(/^(\S+)\s+(.*)$/), soglie = [];
    for (let k = g + 2; k + 1 < fine; k += 2) if (/^[1-5]$/.test(L[k])) soglie.push({ livello: +L[k], testo: L[k + 1] });
    if (m && NOMI[m[1]] && soglie.length === 5) out.pericolo = { p: NOMI[m[1]], nome: m[1], unita: m[2], soglie };
  }
  return out;
}
// Grafico di previsione: per ogni giorno futuro, la mediana e l'intervallo minimo–massimo.
function previsione(j, p, adesso) {
  const tr = (j.plot && j.plot.data) || [], per = {};
  const add = (t, campo, f) => { if (!t) return; (t.x || []).forEach((x, k) => { const y = t.y && t.y[k]; if (typeof y !== "number" || new Date(x) <= adesso) return; const d = String(x).slice(0, 10), o = per[d] || (per[d] = {}); o[campo] = o[campo] === undefined ? y : f(o[campo], y); }); };
  const med = tr.find(t => t.name === "Median");
  add(med, "mediana_min", Math.min); add(med, "mediana_max", Math.max);
  tr.filter(t => /^Min\. \/ Max\./.test(t.name || "")).forEach(t => { add(t, "min", Math.min); add(t, "max", Math.max); });
  const giorni = Object.entries(per).sort().map(([data, o]) => ({ data, ...o }));
  return giorni.length ? { p, giorni } : null;
}
async function stazioni() {
  const q = `{ water { observations { stations(where:{ latitude:{_gte:${TI.s},_lte:${TI.n}}, longitude:{_gte:${TI.w},_lte:${TI.e}}, status:{_eq:"Aufgebaut"} }, limit:500) { no name riverName } } } }`;
  const r = await fetch(API, { method: "POST", headers: { "content-type": "application/json", "User-Agent": UA }, body: JSON.stringify({ query: q }) });
  if (!r.ok) throw new Error("stazioni " + r.status);
  return (await r.json()).data.water.observations.stations;
}
async function main() {
  const adesso = new Date(), st = await stazioni(), out = {};
  for (const s of st) {
    try {
      const html = await get(`${BASE}/de/seen-und-fluesse/stationen-und-daten/${s.no}`); await sleep(DELAY);
      const d = pagina(html); if (!d) continue;
      for (const [tipo, p] of [["q_forecast", "Q"], ["p_forecast", "W"]]) {
        if (!html.includes(`/plots/${tipo}/${s.no}_${tipo}_de`)) continue;
        try { const pr = previsione(await get(`${BASE}/plots/${tipo}/${s.no}_${tipo}_de.json`, true), p, adesso); if (pr) (d.previsioni || (d.previsioni = {}))[p] = pr; } catch (e) { console.warn(s.no, tipo, e.message); }
        await sleep(DELAY);
      }
      out[s.no] = { nome: s.name, acqua: s.riverName, ...d };
    } catch (e) { console.warn(s.no, e.message); if (/^403/.test(e.message)) break; }
  }
  const res = {
    fonte: "UFAM, Dati idrologici e previsioni (hydrodaten.admin.ch)",
    url: "https://www.hydrodaten.admin.ch/",
    avviso: "In caso di allerta fanno stato le indicazioni del bollettino dei pericoli naturali (www.naturgefahren.ch). Le previsioni sono risultati diretti dei modelli.",
    generato: adesso.toISOString(),
    stazioni: out,
  };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(res));
  console.log(`scritto ${OUT}: ${Object.keys(out).length} stazioni su ${st.length}`);
  if (!Object.keys(out).length) process.exit(1);
}
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = { pagina, previsione };
