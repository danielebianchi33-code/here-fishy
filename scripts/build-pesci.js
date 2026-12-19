#!/usr/bin/env node
// Pesci e lamprede del Ticino da GBIF (api.gbif.org), scelta di DaDo del 17.12.2026 ("Banca nazionale più liste laghi").
// Stesso metodo degli insetti (scripts/build-insetti.js): ritrovamenti con coordinate nel Ticino (GADM CHE.21_1), pagine da 300,
// pausa tra le richieste e User-Agent del progetto (condizioni d'uso GBIF). Si tengono solo licenze CC0 e CC BY (dal 19.12.2026 niente CC BY-NC),
// e ogni dataset è citato con titolo, licenza e link.
// Nella tassonomia GBIF i pesci con pinne raggiate non hanno una "classe": si cercano quindi per ordine. Gli ordini sono quelli
// presenti nel Ticino nella "Swiss National Fish Databank" (info fauna, GBIF 98436813-7443-41cf-ae89-c53d199af8d0), letti il
// 17.12.2026; lo script controlla che ogni chiave GBIF corrisponda ancora al nome dell'ordine, altrimenti si ferma.
// Nessun dato viene inventato: specie, luogo, precisione e data sono quelli del record GBIF.
const fs = require("fs"), path = require("path");
const API = process.env.GBIF_API || "https://api.gbif.org/v1";
const OUT = process.env.OUT || path.join(__dirname, "..", "data", "pesci-ti.json");
const DELAY = +(process.env.DELAY_MS || 1000);
const UA = "HereFishy-data-build (+https://github.com/danielebianchi33-code/here-fishy)";
const GADM = "CHE.21_1";
const ORDINI = [
  [1153, "Cypriniformes"], [1313, "Salmoniformes"], [587, "Perciformes"], [590, "Scorpaeniformes"], [495, "Anguilliformes"],
  [708, "Siluriformes"], [549, "Gadiformes"], [538, "Clupeiformes"], [771, "Petromyzontiformes"], [548, "Esociformes"],
  [1103, "Acipenseriformes"], [550, "Gasterosteiformes"],
].map(([key, nome]) => ({ key, nome }));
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
const r5 = v => Math.round(v * 1e5) / 1e5;
// Ritrovamenti uguali in tutto (stessa specie, punto, precisione, data e dataset) diventano una riga con il numero.
function righe(t, nuovo) {
  const m = new Map();
  for (const r of t) {
    const x = [r.s, r.f, r.o, r.la, r.lo, r.u, r.a, r.m, nuovo.get(r.d)], k = JSON.stringify(x);
    if (m.has(k)) m.get(k)[9]++; else m.set(k, [...x, 1]);
  }
  return [...m.values()];
}
async function main() {
  for (const O of ORDINI) {
    const j = await get(`${API}/species/${O.key}`); await sleep(DELAY);
    if (j.canonicalName !== O.nome) throw new Error(`La chiave GBIF ${O.key} ora è "${j.canonicalName}", non "${O.nome}": controllare gli ordini.`);
  }
  const rec = [], dsKeys = [];
  for (const O of ORDINI) {
    for (let off = 0; ; off += 300) {
      const j = await get(`${API}/occurrence/search?gadmGid=${GADM}&orderKey=${O.key}&hasCoordinate=true&hasGeospatialIssue=false&occurrenceStatus=PRESENT&limit=300&offset=${off}`);
      for (const r of j.results || []) {
        if (!r.species || typeof r.decimalLatitude !== "number" || typeof r.decimalLongitude !== "number") continue;
        let d = dsKeys.indexOf(r.datasetKey); if (d < 0) { dsKeys.push(r.datasetKey); d = dsKeys.length - 1; }
        rec.push({ s: r.species, f: r.family || null, o: O.nome, la: r5(r.decimalLatitude), lo: r5(r.decimalLongitude),
          u: typeof r.coordinateUncertaintyInMeters === "number" && isFinite(r.coordinateUncertaintyInMeters) ? Math.round(r.coordinateUncertaintyInMeters) : null,
          a: r.year || null, m: r.month || null, d, lic: r.license || "" });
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
    titolo: "Ritrovamenti di pesci e lamprede nel Ticino",
    fonte: "https://www.gbif.org",
    citazione: "GBIF.org, ricerca dei ritrovamenti (occurrence search API)",
    avviso: "Ritrovamenti pubblicati su GBIF, soprattutto dalla banca dati nazionale dei pesci di info fauna: dicono dove e quando un pesce è stato catturato o osservato, non se c'è oggi. Il punto è preciso solo entro la distanza indicata nel dato.",
    generato: new Date().toISOString(),
    filtro: { gadm: GADM, ordini: ORDINI.map(o => ({ nome: o.nome, gbif: o.key })) },
    dataset: usati.map(d => dataset[d]),
    scartati_licenza: rec.length - tenuti.length,
    campi: ["specie", "famiglia", "ordine", "lat", "lon", "precisione_m", "anno", "mese", "dataset", "numero"],
    r: righe(tenuti, nuovo),
  };
  fs.writeFileSync(OUT, JSON.stringify(out) + "\n");
  const n = out.r.reduce((s, x) => s + x[9], 0), sp = new Set(out.r.map(x => x[0])).size;
  console.log(`Scritto ${OUT}: ${out.r.length} righe, ${n} ritrovamenti, ${sp} specie, ${out.dataset.length} dataset, ${out.scartati_licenza} scartati per licenza.`);
}
main().catch(e => { console.error(e); process.exit(1); });
