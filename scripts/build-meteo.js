#!/usr/bin/env node
// Elenco delle stazioni meteo automatiche di MeteoSvizzera (SwissMetNet) nel riquadro del Ticino,
// dai metadati ufficiali ogd-smn_meta_stations.csv (Latin1), salvati in data/meteo-stazioni-meta.csv.
// Uso: node scripts/build-meteo.js   (per aggiornare: riscaricare prima il CSV, vedi URL sotto)
const fs = require("fs"), path = require("path");
const URL = "https://data.geo.admin.ch/ch.meteoschweiz.ogd-smn/ogd-smn_meta_stations.csv";
const SRC = path.join(__dirname, "..", "data", "meteo-stazioni-meta.csv");
const OUT = path.join(__dirname, "..", "data", "meteo-stazioni-ti.json");
const TI = { s: 45.82, n: 46.63, w: 8.37, e: 9.18 }; // stesso riquadro dell'app
function leggi(testo) {
  const righe = testo.split(/\r?\n/).filter(Boolean), h = righe[0].split(";");
  return righe.slice(1).map(r => { const c = r.split(";"), o = {}; h.forEach((k, i) => o[k] = c[i]); return o; });
}
function stazioni(testo) {
  return leggi(testo).map(o => ({
    id: o.station_abbr, nome: o.station_name, cantone: o.station_canton,
    lat: +o.station_coordinates_wgs84_lat, lon: +o.station_coordinates_wgs84_lon,
    quota: Math.round(+o.station_height_masl), url: o.station_url_it,
  })).filter(s => s.id && s.lat >= TI.s && s.lat <= TI.n && s.lon >= TI.w && s.lon <= TI.e)
    .sort((a, b) => a.nome.localeCompare(b.nome, "it"));
}
if (require.main === module) {
  const st = stazioni(fs.readFileSync(SRC, "latin1"));
  if (st.length < 10) throw new Error("troppe poche stazioni: " + st.length);
  fs.writeFileSync(OUT, JSON.stringify({
    titolo: "Stazioni meteorologiche automatiche di MeteoSvizzera (SwissMetNet) nel riquadro del Ticino",
    fonte: URL, licenza: "Fonte: MeteoSvizzera (CC BY 4.0)", stazioni: st,
  }, null, 1));
  console.log(`scritto ${OUT}: ${st.length} stazioni (${st.map(s => s.id).join(", ")})`);
}
module.exports = { stazioni, leggi };
