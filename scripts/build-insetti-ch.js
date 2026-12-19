#!/usr/bin/env node
// Periodo di volo degli insetti d'acqua in tutta la Svizzera (richiesta di DaDo, 19.12.2026): per ogni specie di effimere,
// plecotteri e tricotteri, quanti adulti sono stati raccolti o osservati in ogni mese, secondo GBIF (api.gbif.org).
// Solo record con licenza CC0 o CC BY (uso commerciale permesso, scelta di DaDo) e stadio "Adult" del vocabolario GBIF.
// Si usano i conteggi per mese (facet) invece di scaricare ogni record: 3 ordini × 12 mesi × 2 licenze richieste, più i nomi delle
// specie e i titoli dei dataset, con una pausa tra le richieste e un User-Agent del progetto (condizioni d'uso GBIF).
// Nessun dato viene inventato: specie, mese e numero sono quelli contati da GBIF.
const fs = require("fs"), path = require("path");
const API = process.env.GBIF_API || "https://api.gbif.org/v1";
const OUT = process.env.OUT || path.join(__dirname, "..", "data", "insetti-ch.json");
const DELAY = +(process.env.DELAY_MS || 1000);
const UA = "HereFishy-data-build (+https://github.com/danielebianchi33-code/here-fishy)";
const ORDINI = [{ k: "E", key: 1225 }, { k: "P", key: 787 }, { k: "T", key: 1003 }];
const LICENZE = ["CC0_1_0", "CC_BY_4_0"];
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
const faccia = (j, campo) => ((j.facets || []).find(f => f.field === campo) || { counts: [] }).counts;
async function main() {
  // Una richiesta per licenza: così di ogni dataset si sa la licenza dei record usati (in un dataset CC BY-NC, come iNaturalist,
  // i singoli record possono essere CC0 o CC BY).
  const conta = new Map(), ds = new Map();
  for (const O of ORDINI) {
    for (let m = 1; m <= 12; m++) {
      for (const L of LICENZE) {
        const q = `${API}/occurrence/search?country=CH&taxonKey=${O.key}&lifeStage=Adult&month=${m}&occurrenceStatus=PRESENT&license=${L}&limit=0&facet=speciesKey&facet=datasetKey&facetLimit=5000`;
        const j = await get(q);
        for (const c of faccia(j, "SPECIES_KEY")) {
          const x = conta.get(c.name) || { o: O.k, mesi: {} }; x.mesi[m] = (x.mesi[m] || 0) + c.count; conta.set(c.name, x);
        }
        for (const c of faccia(j, "DATASET_KEY")) { const x = ds.get(c.name) || new Set(); x.add(L); ds.set(c.name, x); }
        console.log(`${O.k} mese ${m} ${L}: ${j.count} adulti`);
        await sleep(DELAY);
      }
    }
  }
  const specie = {};
  for (const [k, x] of conta) {
    const j = await get(`${API}/species/${k}`); await sleep(DELAY);
    const n = j.species || j.canonicalName; if (!n) continue;
    if (specie[n]) { for (const [m, c] of Object.entries(x.mesi)) specie[n].mesi[m] = (specie[n].mesi[m] || 0) + c; } else specie[n] = x;
  }
  const dataset = [];
  for (const [k, L] of ds) {
    const j = await get(`${API}/dataset/${k}`); await sleep(DELAY);
    const lic = L.has("CC_BY_4_0") ? "CC BY 4.0" : "CC0 1.0", gen = licNome(j.license);
    dataset.push({ key: k, titolo: j.title || k, doi: j.doi || null, licenza: lic, ...(gen !== lic ? { licenza_dataset: gen } : {}), url: `https://www.gbif.org/dataset/${k}` });
  }
  const out = {
    formato: 1,
    titolo: "Adulti di effimere, plecotteri e tricotteri raccolti in Svizzera, per mese",
    fonte: "https://www.gbif.org",
    citazione: "GBIF.org, ricerca dei ritrovamenti (occurrence search API), conteggi per specie e mese",
    avviso: "Quante volte sono stati raccolti o osservati adulti in Svizzera in ogni mese, secondo GBIF: non è una previsione di schiusa.",
    generato: new Date().toISOString(),
    filtro: { paese: "CH", stadio: "Adult", licenze: LICENZE, ordini: ORDINI },
    dataset: dataset.sort((a, b) => a.key.localeCompare(b.key)),
    specie: Object.fromEntries(Object.entries(specie).sort((a, b) => a[0].localeCompare(b[0]))),
  };
  fs.writeFileSync(OUT, JSON.stringify(out) + "\n");
  console.log(`Scritto ${OUT}: ${Object.keys(out.specie).length} specie, ${out.dataset.length} dataset.`);
}
main().catch(e => { console.error(e); process.exit(1); });
