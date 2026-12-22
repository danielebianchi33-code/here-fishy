#!/usr/bin/env node
// Archivio storico lungo (scelta di DaDo, 15.12.2026): valori giornalieri dal primo anno disponibile, per il futuro algoritmo dei pesi.
// Scarica una volta (si può ripetere per aggiornare) e salva compresso in OUT_DIR/storico-lungo/:
//   ufam/<numero>.json.gz   livello (W), portata (Q), temperatura dell'acqua (WT): media, minimo e massimo del giorno,
//                           dal servizio dati UFAM (data.bafu.admin.ch/api, "Open use. Must provide the source"), stazioni attive del riquadro del Ticino.
//                           I valori restano come li dà l'UFAM: [timestamp, valore], senza reinterpretare l'ora.
//   meteo/<id>_d_*.csv.gz   file giornalieri ufficiali di MeteoSvizzera (historical + recent), così come pubblicati (CC BY 4.0, "Fonte: MeteoSvizzera"),
//                           più i file di descrizione dei parametri e dell'inventario.
//   meteo/<id>_h_*.csv.gz   con la fonte "orario" (richiesta di DaDo, 22.12.2026): file orari ufficiali di MeteoSvizzera (historical per decennio
//                           + recent), così come pubblicati, per l'andamento della pressione (prestah0, pp0qffh0, pp0qnhh0) e degli altri parametri.
//   laghi/<lago>.json.gz    Alplakes, Eawag (CC BY 4.0): media, minimo e massimo del giorno (ora svizzera) a 1, 5, 10, 20, 30 e 50 m,
//                           dal modello Simstrat (valori di modello, non misure).
//   insetti/adulti-ti.json.gz  adulti di effimere, plecotteri e tricotteri ritrovati nel Ticino con la data completa (GBIF, stesse
//                           licenze ammesse di build-insetti.js), per la prova sullo sfarfallamento (scelta di DaDo, 15.12.2026).
//                           Con la quota del punto (campo q, metri) dal servizio altimetrico swisstopo (api3.geo.admin.ch, © swisstopo).
//   indice.json             fonti, licenze, data dello scarico e conteggi.
// Uso: node scripts/storico-lungo.js [ufam] [meteo] [laghi] [insetti] [orario]   (senza argomenti: le prime tre). Pausa tra le richieste, User-Agent del progetto.
const fs = require("fs"), path = require("path"), zlib = require("zlib");
const OUT = path.join(process.env.OUT_DIR || path.join(__dirname, ".."), "storico-lungo");
const UA = "HereFishy/1.0 (+https://github.com/danielebianchi33-code/here-fishy)";
const PAUSA = +(process.env.PAUSA_MS || 1000);
const TI = { w: 8.35, e: 9.2, s: 45.8, n: 46.65 }; // stesso riquadro di build-hydrodaten.js
const sleep = ms => new Promise(r => setTimeout(r, ms));
const gz = (file, txt) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, zlib.gzipSync(txt, { level: 9 })); return fs.statSync(file).size; };
async function fetchOk(url, opt = {}, tent = 3) {
  for (let i = 1; ; i++) {
    try { const r = await fetch(url, { ...opt, headers: { "User-Agent": UA, ...(opt.headers || {}) } }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r; }
    catch (e) { if (i >= tent) throw new Error(`${e.message} ${url}`); await sleep(PAUSA * 5 * i); }
  }
}

/* ---------- UFAM ---------- */
const API = "https://data.bafu.admin.ch/api";
async function gql(q) {
  const r = await fetchOk(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ query: q }) });
  const j = await r.json(); if (j.errors) throw new Error(j.errors.map(e => e.message).join("; "));
  return j.data.water.observations;
}
// Righe di una tabella giornaliera in una finestra di tempo; se la finestra tocca il limite di 10'000 righe la divide in due.
async function finestra(tab, no, da, a) {
  const q = `{ water { observations { ${tab}(where:{ station:{ no:{_eq:"${no}"} }, timestamp:{_gte:"${da.toISOString()}",_lt:"${a.toISOString()}"} }, limit:10000) { parameterName timestamp value } } } }`;
  const rows = (await gql(q))[tab]; await sleep(PAUSA);
  if (rows.length < 10000) return rows;
  const m = new Date((da.getTime() + a.getTime()) / 2);
  return [...await finestra(tab, no, da, m), ...await finestra(tab, no, m, a)];
}
async function ufam() {
  const st = (await gql(`{ water { observations { stations(where:{ latitude:{_gte:${TI.s},_lte:${TI.n}}, longitude:{_gte:${TI.w},_lte:${TI.e}}, status:{_eq:"Aufgebaut"} }, limit:500) { no name riverName latitude longitude coverageFrom coverageTo } } } }`)).stations;
  const fine = new Date(Date.UTC(new Date().getUTCFullYear() + 1, 0, 1)), out = [];
  for (const s of st.sort((a, b) => a.no.localeCompare(b.no))) {
    const par = {};
    for (const [tab, k] of [["data_1day_mean", "media"], ["data_1day_min", "minimo"], ["data_1day_max", "massimo"]]) {
      // finestre di 8 anni: 3 parametri × 8 × 366 giorni restano sotto le 10'000 righe
      for (let y = 1900; y < fine.getUTCFullYear(); y += 8) {
        const rows = await finestra(tab, s.no, new Date(Date.UTC(y, 0, 1)), new Date(Math.min(Date.UTC(y + 8, 0, 1), fine.getTime())));
        for (const r of rows) ((par[r.parameterName] || (par[r.parameterName] = {}))[k] || (par[r.parameterName][k] = [])).push([r.timestamp, r.value]);
      }
    }
    for (const p of Object.values(par)) for (const a of Object.values(p)) a.sort((x, y) => x[0] < y[0] ? -1 : 1);
    const riass = Object.fromEntries(Object.entries(par).map(([p, o]) => [p, { giorni: (o.media || []).length, dal: o.media && o.media[0] ? o.media[0][0].slice(0, 10) : null, al: o.media && o.media.length ? o.media[o.media.length - 1][0].slice(0, 10) : null }]));
    const size = gz(path.join(OUT, "ufam", s.no + ".json.gz"), JSON.stringify({ formato: 1, fonte: "Ufficio federale dell'ambiente (UFAM), servizio dati data.bafu.admin.ch", licenza: "Open use. Must provide the source.", stazione: s, parametri: par }));
    console.log(`UFAM ${s.no} ${s.name}: ${JSON.stringify(riass)} ${size} byte`);
    out.push({ no: s.no, nome: s.name, acqua: s.riverName, parametri: riass, byte: size });
  }
  return out;
}

/* ---------- MeteoSvizzera ---------- */
const STAC = process.env.METEO_STAC || "https://data.geo.admin.ch/api/stac/v1/collections/ch.meteoschweiz.ogd-smn";
async function meteo() {
  const st = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "meteo-stazioni-ti.json"), "utf8")).stazioni.map(s => s.id);
  const out = [];
  for (const meta of ["ogd-smn_meta_parameters.csv", "ogd-smn_meta_datainventory.csv", "ogd-smn_meta_stations.csv"]) {
    const t = Buffer.from(await (await fetchOk(`https://data.geo.admin.ch/ch.meteoschweiz.ogd-smn/${meta}`)).arrayBuffer()); await sleep(PAUSA);
    gz(path.join(OUT, "meteo", meta + ".gz"), t);
  }
  for (const id of st) {
    const item = await (await fetchOk(`${STAC}/items/${id.toLowerCase()}`)).json(); await sleep(PAUSA);
    const files = Object.entries(item.assets || {}).filter(([k]) => /_d_(historical|recent)\.csv$/.test(k));
    for (const [k, a] of files) {
      const t = Buffer.from(await (await fetchOk(a.href)).arrayBuffer()); await sleep(PAUSA);
      const righe = t.toString("latin1").split("\n").filter(Boolean), size = gz(path.join(OUT, "meteo", k + ".gz"), t);
      const dal = (righe[1] || "").split(";")[1] || null, al = (righe[righe.length - 1] || "").split(";")[1] || null;
      console.log(`Meteo ${k}: ${righe.length - 1} giorni (${dal} – ${al}) ${size} byte`);
      out.push({ file: k, giorni: righe.length - 1, dal, al, byte: size });
    }
  }
  return out;
}

/* ---------- MeteoSvizzera, file orari (richiesta di DaDo, 22.12.2026) ---------- */
async function orario() {
  const st = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "meteo-stazioni-ti.json"), "utf8")).stazioni.map(s => s.id);
  const out = [];
  for (const id of st) {
    const item = await (await fetchOk(`${STAC}/items/${id.toLowerCase()}`)).json(); await sleep(PAUSA);
    const files = Object.entries(item.assets || {}).filter(([k]) => /_h_(historical_\d{4}-\d{4}|recent)\.csv$/.test(k));
    for (const [k, a] of files) {
      const t = Buffer.from(await (await fetchOk(a.href)).arrayBuffer()); await sleep(PAUSA);
      const righe = t.toString("latin1").split("\n").filter(Boolean), size = gz(path.join(OUT, "meteo", k + ".gz"), t);
      const dal = (righe[1] || "").split(";")[1] || null, al = (righe[righe.length - 1] || "").split(";")[1] || null;
      console.log(`Meteo orario ${k}: ${righe.length - 1} ore (${dal} – ${al}) ${size} byte`);
      out.push({ file: k, ore: righe.length - 1, dal, al, byte: size });
    }
  }
  return out;
}

/* ---------- Alplakes ---------- */
const ALP = "https://alplakes-api.eawag.ch";
const LAGHI = ["maggiore", "upperlugano", "lowerlugano"], PROF = [1, 5, 10, 20, 30, 50];
const ymd = d => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Zurich" }).format(d);
const r2 = v => Math.round(v * 100) / 100;
async function laghi() {
  const meta = await (await fetchOk(`${ALP}/simulations/1d/metadata`, { headers: { Accept: "application/json" } })).json(); await sleep(PAUSA);
  const ss = (meta.find(m => m.model === "simstrat") || {}).lakes || [], out = [];
  for (const L of LAGHI) {
    const m = ss.find(x => x.name === L); if (!m) { console.warn(L, "non nei metadati"); continue; }
    const giorni = {}, y0 = +m.start_date.slice(0, 4), y1 = +m.end_date.slice(0, 4);
    for (let y = y0; y <= y1; y++) {
      const da = `${y}01010000`, a = y === y1 ? m.end_date.replace(/-/g, "") + "2359" : `${y + 1}01010000`;
      const dt = await (await fetchOk(`${ALP}/simulations/1d/depthtime/simstrat/${L}/${da}/${a}?variables=T`, { headers: { Accept: "application/json" } })).json(); await sleep(PAUSA);
      const D = (dt.depth && dt.depth.data) || [], T = dt.time || [], V = dt.variables && dt.variables.T && dt.variables.T.data;
      if (!V) { console.warn(L, y, "senza dati"); continue; }
      const righe = PROF.map(p => { let k = -1, b = Infinity; D.forEach((d, i) => { if (Math.abs(d - p) < b) { b = Math.abs(d - p); k = i; } }); return b <= 0.5 ? k : -1; });
      const per = {};
      T.forEach((t, j) => { const g = ymd(new Date(t)); (per[g] || (per[g] = [])).push(j); });
      for (const [g, js] of Object.entries(per)) {
        const o = { n: js.length };
        PROF.forEach((p, i) => { const k = righe[i]; if (k < 0) return; const v = js.map(j => V[k][j]).filter(x => typeof x === "number" && isFinite(x)); if (v.length) o[p] = [r2(v.reduce((s, x) => s + x, 0) / v.length), r2(Math.min(...v)), r2(Math.max(...v))]; });
        if (Object.keys(o).length > 1 && (!giorni[g] || giorni[g].n < o.n)) giorni[g] = o;
      }
      console.log(`Laghi ${L} ${y}: ${Object.keys(per).length} giorni`);
    }
    // il modello va anche qualche giorno avanti (previsione): nell'archivio restano solo i giorni fino a oggi
    const oggi = ymd(new Date()), g = Object.keys(giorni).filter(k => k <= oggi).sort(), size = gz(path.join(OUT, "laghi", L + ".json.gz"), JSON.stringify({
      formato: 1, fonte: "Data: Alplakes, Eawag (CC BY 4.0)", modello: "Simstrat 1D (valori di modello, non misure)", lago: L,
      campi: "per giorno (ora svizzera): n = valori del modello nel giorno; per profondità in m: [media, minimo, massimo] in °C", giorni: Object.fromEntries(g.map(k => [k, giorni[k]]))
    }));
    out.push({ lago: L, giorni: g.length, dal: g[0], al: g[g.length - 1], byte: size });
    console.log(`Laghi ${L}: ${g.length} giorni (${g[0]} – ${g[g.length - 1]}) ${size} byte`);
  }
  return out;
}

// Adulti del Ticino da GBIF con giorno, mese e anno (il file dell'app tiene solo mese e anno). Si tengono solo i record con
// lo stadio "Adult" nel vocabolario GBIF e con licenza CC0 o CC BY (dal 19.12.2026, scelta di DaDo, niente CC BY-NC); ogni dataset è citato con titolo e licenza.
const GBIF = "https://api.gbif.org/v1", ORDINI_GBIF = { E: 1225, P: 787, T: 1003 };
const LIC_OK = /publicdomain\/zero|licenses\/by\/4\.0|^CC0_1_0$|^CC_BY_4_0$/i;
// WGS84 → LV95 con le formule approssimate pubblicate da swisstopo (precisione di circa 1 m; controllo: l'osservatorio
// di Berna 46.95108, 7.43864 dà 2600000 / 1200000): basta per leggere la quota del punto.
function lv95(lat, lon) {
  const p = (lat * 3600 - 169028.66) / 10000, l = (lon * 3600 - 26782.5) / 10000;
  return [2600072.37 + 211455.93 * l - 10938.51 * l * p - 0.36 * l * p * p - 44.54 * l ** 3,
          1200147.07 + 308807.95 * p + 3745.25 * l * l + 76.63 * p * p - 194.56 * l * l * p + 119.79 * p ** 3];
}
async function insetti() {
  const r = [], ds = new Map();
  for (const [o, key] of Object.entries(ORDINI_GBIF)) {
    for (let off = 0; ; off += 300) {
      const j = await (await fetchOk(`${GBIF}/occurrence/search?gadmGid=CHE.21_1&taxonKey=${key}&lifeStage=Adult&hasCoordinate=true&hasGeospatialIssue=false&occurrenceStatus=PRESENT&limit=300&offset=${off}`)).json();
      for (const x of j.results || []) {
        if (!x.species || typeof x.decimalLatitude !== "number" || typeof x.decimalLongitude !== "number" || !x.year || !x.month) continue;
        r.push({ o, s: x.species, la: x.decimalLatitude, lo: x.decimalLongitude,
          u: typeof x.coordinateUncertaintyInMeters === "number" ? Math.round(x.coordinateUncertaintyInMeters) : null,
          a: x.year, m: x.month, g: x.day || null, data: x.eventDate || null, n: x.individualCount || null, ds: x.datasetKey, lic: x.license || "", id: x.key });
      }
      console.log(`insetti ${o}: ${Math.min(off + 300, j.count || 0)} di ${j.count}`);
      await sleep(PAUSA);
      if (j.endOfRecords || !(j.results || []).length) break;
    }
  }
  for (const k of new Set(r.map(x => x.ds))) {
    const j = await (await fetchOk(`${GBIF}/dataset/${k}`)).json(); await sleep(PAUSA);
    ds.set(k, { key: k, titolo: j.title || k, doi: j.doi || null, licenza: j.license || null, url: `https://www.gbif.org/dataset/${k}` });
  }
  const ok = r.filter(x => LIC_OK.test(x.lic) || (!x.lic && LIC_OK.test(ds.get(x.ds).licenza || "")));
  // Quota del punto (scelta di DaDo, 15.12.2026): una richiesta per punto diverso, con la pausa del progetto.
  const quote = new Map();
  for (const x of ok) {
    const k = x.la + "," + x.lo; if (quote.has(k)) continue;
    const [e, n] = lv95(x.la, x.lo);
    try { const j = await (await fetchOk(`https://api3.geo.admin.ch/rest/services/height?easting=${e.toFixed(1)}&northing=${n.toFixed(1)}&sr=2056`)).json(); quote.set(k, j.height != null && isFinite(+j.height) ? Math.round(+j.height) : null); }
    catch (err) { quote.set(k, null); }
    await sleep(PAUSA);
  }
  for (const x of ok) x.q = quote.get(x.la + "," + x.lo);
  const usati = [...new Set(ok.map(x => x.ds))];
  const kb = gz(path.join(OUT, "insetti", "adulti-ti.json.gz"), JSON.stringify({
    fonte: "GBIF.org, ricerca dei ritrovamenti (occurrence search API)", filtro: { gadm: "CHE.21_1", stadio: "Adult", ordini: ORDINI_GBIF },
    avviso: "Date in cui qualcuno ha raccolto o osservato un adulto: non sono l'inizio dello sfarfallamento.",
    dataset: usati.map(k => ds.get(k)), scartati_licenza: r.length - ok.length, r: ok.map(({ lic, ...x }) => x) })) / 1024;
  return { record: ok.length, con_giorno: ok.filter(x => x.g).length, con_quota: ok.filter(x => x.q != null).length, scartati_licenza: r.length - ok.length, dataset: usati.length, kb: Math.round(kb) };
}

async function main() {
  const quali = process.argv.slice(2).length ? process.argv.slice(2) : ["ufam", "meteo", "laghi"];
  const fIdx = path.join(OUT, "indice.json");
  const idx = fs.existsSync(fIdx) ? JSON.parse(fs.readFileSync(fIdx, "utf8")) : { formato: 1, scopo: "Archivio storico giornaliero per il futuro algoritmo dei pesi (scelta di DaDo, 15.12.2026). Nessun dato degli utenti." };
  idx.fonti = {
    ufam: { fonte: "Ufficio federale dell'ambiente (UFAM), servizio dati", url: API, licenza: "Open use. Must provide the source." },
    meteo: { fonte: "Fonte: MeteoSvizzera", url: "https://data.geo.admin.ch/browser/index.html#/collections/ch.meteoschweiz.ogd-smn", licenza: "CC BY 4.0" },
    laghi: { fonte: "Data: Alplakes, Eawag (CC BY 4.0)", url: ALP, licenza: "CC BY 4.0", nota: "Valori del modello Simstrat, non misure." },
    orario: { fonte: "Fonte: MeteoSvizzera", url: "https://data.geo.admin.ch/browser/index.html#/collections/ch.meteoschweiz.ogd-smn", licenza: "CC BY 4.0", nota: "File orari così come pubblicati." },
    insetti: { fonte: "GBIF.org", url: GBIF, licenza: "CC0 o CC BY 4.0 secondo il dataset (elenco nel file)" }
  };
  const fn = { ufam, meteo, laghi, insetti, orario };
  for (const k of quali) {
    if (!fn[k]) throw new Error("fonte sconosciuta: " + k);
    const t0 = Date.now(); idx[k] = { scaricato: new Date().toISOString(), contenuto: await fn[k]() }; idx[k].minuti = Math.round((Date.now() - t0) / 6e4);
    fs.writeFileSync(fIdx, JSON.stringify(idx, null, 1));
  }
}
main().catch(e => { console.error(e.message); process.exit(1); });
