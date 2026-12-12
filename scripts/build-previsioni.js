#!/usr/bin/env node
// Previsioni locali di MeteoSvizzera (collezione STAC ch.meteoschweiz.ogd-local-forecasting su data.geo.admin.ch,
// "Fonte: MeteoSvizzera", uso libero con citazione della fonte). Ogni ora MeteoSvizzera pubblica un file per parametro
// con tutti i ~6000 punti della Svizzera (circa 1,3 MB per i valori giornalieri): troppo per un telefono in valle.
// Questo script prende l'ultima esecuzione completa dei 6 parametri giornalieri, tiene solo le stazioni e i centri dei
// codici postali (point_type_id 1 e 2) nel riquadro fisso del Ticino e scrive un file piccolo per l'app.
// Scelta di DaDo (12.12.2026): previsione del giorno scelto; oltre 7 giorni da oggi il dato non si considera (lo fa l'app).
const fs = require("fs"), path = require("path");
const BASE = process.env.MS_BASE || "https://data.geo.admin.ch";
const COLL = "ch.meteoschweiz.ogd-local-forecasting";
const OUT = process.env.OUT || path.join(__dirname, "..", "data", "previsioni-ti.json");
const UA = "HereFishy-data-build (+https://github.com/danielebianchi33-code/here-fishy)";
const TI = { s: 45.82, n: 46.63, w: 8.37, e: 9.18 }; // stesso riquadro dell'app
// Ordine dei valori di ogni giorno nel file d'uscita.
const PAR = ["jp2000d0", "tre200pn", "tre200px", "rka150p0", "rreq10p0", "rreq90p0"];
const SIMBOLI = require(path.join(__dirname, "..", "data", "meteo-simboli.json"));

async function get(url, json) {
  const r = await fetch(url, { headers: { "User-Agent": UA } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  // I CSV delle previsioni locali sono in Latin1 (ISO-8859-1), come dice la documentazione di MeteoSvizzera.
  return json ? r.json() : Buffer.from(await r.arrayBuffer()).toString("latin1");
}
function righe(txt) {
  const rr = txt.replace(/^﻿/, "").trim().split(/\r?\n/), h = rr[0].split(";");
  return rr.slice(1).map(r => { const c = r.split(";"), o = {}; h.forEach((k, i) => o[k] = c[i] === undefined ? "" : c[i]); return o; });
}
const num = s => s === "" || s == null ? null : (isFinite(+s) ? +s : null);
// Punti nel riquadro del Ticino: stazioni (1) e centri dei codici postali (2). I punti di montagna (3) sono cime,
// passi e capanne: si escludono perché la loro previsione non descrive il fondovalle dove scorrono i fiumi.
function punti(metaTxt) {
  return righe(metaTxt).filter(p => (p.point_type_id === "1" || p.point_type_id === "2"))
    .map(p => ({ t: +p.point_type_id, id: +p.point_id, n: p.point_name, cap: p.postal_code || "", st: p.station_abbr || "",
      h: num(p.point_height_masl), lat: num(p.point_coordinates_wgs84_lat), lon: num(p.point_coordinates_wgs84_lon) }))
    .filter(p => p.lat >= TI.s && p.lat <= TI.n && p.lon >= TI.w && p.lon <= TI.e);
}
// Ultima esecuzione (AAAAMMGGHHMM) per cui esistono tutti i parametri giornalieri.
function ultimaCorsa(items) {
  const corse = {};
  for (const f of items) for (const [k, a] of Object.entries(f.assets || {})) {
    const m = /^vnut12\.lssw\.(\d{12})\.([a-z0-9]+)\.csv$/.exec(k);
    if (m && PAR.includes(m[2])) (corse[m[1]] || (corse[m[1]] = {}))[m[2]] = a.href;
  }
  const ok = Object.keys(corse).filter(c => PAR.every(p => corse[c][p])).sort();
  return ok.length ? { corsa: ok[ok.length - 1], href: corse[ok[ok.length - 1]] } : null;
}
// Unisce i file dei parametri: per ogni punto, un elenco di giorni con i 6 valori (null se mancano).
function unisci(pp, files) {
  const idx = new Map(pp.map(p => [p.t + ":" + p.id, p])), giorni = new Set(), val = {};
  PAR.forEach((par, j) => {
    for (const r of righe(files[par])) {
      const k = r.point_type_id + ":" + r.point_id; if (!idx.has(k)) continue;
      const d = String(r.Date || "").slice(0, 8); if (!/^\d{8}$/.test(d)) continue;
      giorni.add(d); const o = val[k] || (val[k] = {}); (o[d] || (o[d] = PAR.map(() => null)))[j] = num(r[par]);
    }
  });
  const G = [...giorni].sort();
  return { giorni: G, punti: pp.filter(p => val[p.t + ":" + p.id]).map(p => ({ ...p, v: G.map(d => (val[p.t + ":" + p.id][d] || null)) })) };
}
async function main() {
  const adesso = new Date();
  const items = (await get(`${BASE}/api/stac/v1/collections/${COLL}/items?limit=100`, true)).features || [];
  const c = ultimaCorsa(items); if (!c) throw new Error("nessuna esecuzione completa delle previsioni");
  const pp = punti(await get(`${BASE}/${COLL}/ogd-local-forecasting_meta_point.csv`));
  const files = {}; for (const p of PAR) files[p] = await get(c.href[p]);
  const u = unisci(pp, files);
  const k = c.corsa, res = {
    fonte: "MeteoSvizzera, previsioni locali (ogd-local-forecasting)",
    url: "https://opendatadocs.meteoswiss.ch/e-forecast-data/e4-local-forecast-data",
    licenza: "Open Data MeteoSvizzera: uso libero, citare \"Fonte: MeteoSvizzera\"",
    corsa: `${k.slice(0, 4)}-${k.slice(4, 6)}-${k.slice(6, 8)}T${k.slice(8, 10)}:${k.slice(10, 12)}Z`,
    generato: adesso.toISOString(),
    valori: PAR,
    nota: "Giorni in ora locale (00–24). jp2000d0: numero del pittogramma, valido di giorno. Precipitazioni in mm: somma, quantile 10% e 90%.",
    simboli: SIMBOLI.simboli, simboli_fonte: SIMBOLI.fonte.url,
    giorni: u.giorni, punti: u.punti,
  };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(res));
  console.log(`scritto ${OUT}: corsa ${res.corsa}, ${u.punti.length} punti, ${u.giorni.length} giorni, ${fs.statSync(OUT).size} byte`);
  if (!u.punti.length || !u.giorni.length) process.exit(1);
}
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = { righe, punti, ultimaCorsa, unisci, PAR };
