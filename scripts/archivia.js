#!/usr/bin/env node
// Archivio giornaliero (scelta di DaDo, 12.12.2026): raccoglie una volta al giorno i file che a ogni aggiornamento
// si perdono (hydrodaten, previsioni MeteoSvizzera, temperatura dei laghi Alplakes) e li salva compressi in
// storico/AAAA/AAAA-MM-GG.json.gz, per poter un giorno stimare il peso di ogni parametro.
// Non contiene dati degli utenti. Le fonti restano quelle dei file originali (campo "fonte" di ciascuno).
const fs = require("fs"), path = require("path"), zlib = require("zlib");
const RAW = process.env.RAW_BASE || "https://raw.githubusercontent.com/danielebianchi33-code/here-fishy";
const OUT_DIR = process.env.OUT_DIR || path.join(__dirname, "..", "out-archivio");
const FILE = { hydrodaten: "dati-hydrodaten/hydrodaten-ti.json", previsioni: "dati-previsioni/previsioni-ti.json", laghi: "dati-laghi/laghi-ti.json" };
const giorno = d => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Zurich" }).format(d); // AAAA-MM-GG, ora svizzera
// Unisce i file scaricati in un solo oggetto; un file mancante resta null e viene elencato.
function unisci(adesso, file) {
  const mancanti = Object.keys(FILE).filter(k => !file[k]);
  return { formato: 1, data: giorno(adesso), archiviato: adesso.toISOString(), mancanti, file: Object.fromEntries(Object.keys(FILE).map(k => [k, file[k] || null])) };
}
const percorso = data => path.join("storico", data.slice(0, 4), data + ".json.gz");
async function main() {
  const adesso = new Date(), file = {};
  for (const [k, p] of Object.entries(FILE)) {
    try { const r = await fetch(`${RAW}/${p}`); if (!r.ok) throw new Error(r.status); file[k] = await r.json(); }
    catch (e) { console.warn(k, "non disponibile:", e.message); }
  }
  const a = unisci(adesso, file);
  if (a.mancanti.length === Object.keys(FILE).length) { console.error("nessun file disponibile"); process.exit(1); }
  const out = path.join(OUT_DIR, percorso(a.data));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, zlib.gzipSync(JSON.stringify(a), { level: 9 }));
  console.log(`scritto ${out}: ${fs.statSync(out).size} byte${a.mancanti.length ? ", mancanti: " + a.mancanti.join(", ") : ""}`);
}
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = { unisci, percorso, giorno, FILE };
