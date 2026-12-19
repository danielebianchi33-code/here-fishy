#!/usr/bin/env node
// Insetti d'acqua del Ticino (effimere, plecotteri, tricotteri) da GBIF (api.gbif.org), scelta di DaDo del 12.12.2026.
// Si scaricano i ritrovamenti con coordinate nel Ticino (GADM CHE.21_1) a pagine da 300, con una pausa tra le richieste
// e un User-Agent che identifica il progetto (condizioni d'uso GBIF: niente carichi eccessivi sulle API).
// Per ogni dataset si salvano titolo, editore, licenza e DOI: le condizioni GBIF chiedono di citare i fornitori e di
// rispettare la licenza di ciascun dataset. Si tengono solo dataset con licenza CC0 o CC BY (dal 19.12.2026 niente CC BY-NC).
// Nessun dato viene inventato: specie, luogo, precisione, data e stadio sono quelli del record GBIF.
const fs = require("fs"), path = require("path");
const API = process.env.GBIF_API || "https://api.gbif.org/v1";
const OUT = process.env.OUT || path.join(__dirname, "..", "data", "insetti-ti.json");
const DELAY = +(process.env.DELAY_MS || 1000);
const UA = "HereFishy-data-build (+https://github.com/danielebianchi33-code/here-fishy)";
const GADM = "CHE.21_1"; // Ticino secondo GADM, come indicato nei record GBIF
const ORDINI = [
  { k: "E", key: 1225, nome: "Ephemeroptera", it: "Effimere" },
  { k: "P", key: 787, nome: "Plecoptera", it: "Plecotteri" },
  { k: "T", key: 1003, nome: "Trichoptera", it: "Tricotteri" },
];
// Dal 19.12.2026 (scelta di DaDo) niente CC BY-NC: l'app potrà avere un uso commerciale, quindi solo licenze che lo permettono.
const LIC_OK = [/creativecommons\.org\/publicdomain\/zero/i, /creativecommons\.org\/licenses\/by\/4\.0/i, /^CC0_1_0$/, /^CC_BY_4_0$/];
const licNome = l => /zero|CC0/i.test(l) ? "CC0 1.0" : /by-nc|BY_NC/i.test(l) ? "CC BY-NC 4.0" : /by\/4|CC_BY_4/i.test(l) ? "CC BY 4.0" : String(l || "");
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url) {
  for (let t = 1; ; t++) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return await r.json();
    } catch (e) { console.warn(`Tentativo ${t}: ${e.message}`); if (t >= 4) throw e; await sleep(DELAY * 5 * t); }
  }
}
function righe(t, nuovo) {
  const m = new Map();
  for (const r of t) {
    const x = [r.o, r.s, r.f, r.la, r.lo, r.u, r.a, r.m, r.st, nuovo.get(r.d)], k = JSON.stringify(x);
    if (m.has(k)) m.get(k)[10]++; else m.set(k, [...x, 1]);
  }
  return [...m.values()];
}
const r5 = v => Math.round(v * 1e5) / 1e5;
const stadio = s => { const x = String(s || "").toLowerCase(); return /adult|imago/.test(x) ? "a" : /juvenile|larva|nymph/.test(x) ? "l" : /pupa/.test(x) ? "p" : null; };
async function main() {
  const rec = [], dsKeys = [];
  for (const O of ORDINI) {
    for (let off = 0; ; off += 300) {
      const j = await get(`${API}/occurrence/search?gadmGid=${GADM}&taxonKey=${O.key}&hasCoordinate=true&hasGeospatialIssue=false&occurrenceStatus=PRESENT&limit=300&offset=${off}`);
      for (const r of j.results || []) {
        if (!r.species || typeof r.decimalLatitude !== "number" || typeof r.decimalLongitude !== "number") continue;
        let d = dsKeys.indexOf(r.datasetKey); if (d < 0) { dsKeys.push(r.datasetKey); d = dsKeys.length - 1; }
        rec.push({ o: O.k, s: r.species, f: r.family || null, la: r5(r.decimalLatitude), lo: r5(r.decimalLongitude),
          u: typeof r.coordinateUncertaintyInMeters === "number" && isFinite(r.coordinateUncertaintyInMeters) ? Math.round(r.coordinateUncertaintyInMeters) : null,
          a: r.year || null, m: r.month || null, st: stadio(r.lifeStage), d, lic: r.license || "" });
      }
      console.log(`${O.nome}: ${Math.min(off + 300, j.count || 0)} di ${j.count}`);
      await sleep(DELAY);
      if (j.endOfRecords || !(j.results || []).length) break;
    }
  }
  const dataset = [];
  for (const k of dsKeys) {
    const j = await get(`${API}/dataset/${k}`); await sleep(DELAY);
    dataset.push({ key: k, titolo: j.title || k, doi: j.doi || null, licenza: licNome(j.license), licenza_url: j.license || null, url: `https://www.gbif.org/dataset/${k}` });
  }
  // Licenza: vale quella del record se c'è, altrimenti quella del dataset; si scartano i record con licenze diverse.
  const ok = l => LIC_OK.some(x => x.test(l));
  const tenuti = rec.filter(r => ok(r.lic || "") || (!r.lic && ok(dataset[r.d].licenza_url || "")));
  const usati = [...new Set(tenuti.map(r => r.d))].sort((a, b) => a - b), nuovo = new Map(usati.map((d, i) => [d, i]));
  // Dal 19.12.2026: in un dataset con licenza CC BY-NC (es. iNaturalist) ogni record ha la sua licenza; si citano le licenze dei
  // record usati e, se diversa, quella generale del dataset (licenza_dataset), così la citazione dice la licenza che vale davvero.
  for (const d of usati) {
    const L = new Set(tenuti.filter(r => r.d === d).map(r => licNome(r.lic || dataset[d].licenza_url || "")));
    const lic = L.has("CC BY 4.0") ? "CC BY 4.0" : "CC0 1.0";
    if (dataset[d].licenza !== lic) { dataset[d].licenza_dataset = dataset[d].licenza; dataset[d].licenza = lic; }
  }
  const out = {
    titolo: "Ritrovamenti di effimere, plecotteri e tricotteri nel Ticino",
    fonte: "https://www.gbif.org",
    citazione: "GBIF.org, ricerca dei ritrovamenti (occurrence search API)",
    avviso: "Ritrovamenti pubblicati su GBIF da musei e altri enti: dicono dove e quando un insetto è stato raccolto o osservato, non se c'è oggi. Il punto è preciso solo entro la distanza indicata nel dato. Non prevedono schiuse.",
    generato: new Date().toISOString(),
    filtro: { gadm: GADM, ordini: ORDINI.map(o => ({ k: o.k, nome: o.nome, it: o.it, gbif: o.key })) },
    stadi: { a: "adulto", l: "larva", p: "pupa" },
    dataset: usati.map(d => dataset[d]),
    scartati_licenza: rec.length - tenuti.length,
    // Ritrovamenti uguali in tutto (stessa specie, punto, precisione, data, stadio e dataset) diventano una riga con il numero.
    campi: ["ordine", "specie", "famiglia", "lat", "lon", "precisione_m", "anno", "mese", "stadio", "dataset", "numero"],
    r: righe(tenuti, nuovo),
  };
  fs.writeFileSync(OUT, JSON.stringify(out) + "\n");
  const n = k => out.r.filter(x => x[0] === k).reduce((s, x) => s + x[10], 0);
  console.log(`Scritto ${OUT}: ${out.r.length} righe, ${n("E") + n("P") + n("T")} ritrovamenti (E ${n("E")}, P ${n("P")}, T ${n("T")}), ${out.dataset.length} dataset, ${out.scartati_licenza} scartati per licenza.`);
}
main().catch(e => { console.error(e); process.exit(1); });
