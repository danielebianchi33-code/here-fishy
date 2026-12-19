// Simulazione della rete esterna: l'app non deve mai dipendere da internet per essere testata.
const path = require("path");
const leaflet = path.dirname(require.resolve("leaflet/dist/leaflet.js"));
// JPEG 1x1 grigio-verde valido
const TILE = Buffer.from("/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/yQALCAABAAEBAREA/8wABgAQEAX/2gAIAQEAAD8A0s8g/9k=", "base64");

const SEARCH = {
  results: [
    { attrs: { label: "<b>Lago Ritom</b> (TI)", lat: 46.54, lon: 8.69 } },
    { attrs: { label: "<b>Piora</b> (TI)", lat: 46.548, lon: 8.705 } },
    { attrs: { label: "<b>Ritomstrasse</b> Zürich", lat: 47.37, lon: 8.54 } },
  ],
};

// Laghi e fiumi simulati (struttura come la risposta reale di identify con geometryFormat=geojson).
const feat = (id, name, geometry, extra = {}) => ({ type: "Feature", featureId: id, id, layerBodId: "x", geometry, properties: { name, label: name, ...extra } });
const poly = (lon, lat, d) => ({ type: "Polygon", coordinates: [[[lon - d, lat - d], [lon + d, lat - d], [lon + d, lat + d], [lon - d, lat + d], [lon - d, lat - d]]] });
const LAKES = [
  feat(18, "Lago Maggiore", poly(8.80, 46.12, 0.03), { seeflaeche_km2: 212.3, hoehenlage_muem: 193, tiefe_see_m: 372 }),
  feat(6, "Lago di Vogorno", poly(8.856, 46.23, 0.005), { seeflaeche_km2: 1.68, hoehenlage_muem: 470, tiefe_see_m: 204 }),
  feat(12, "Lago Ritom", poly(8.69, 46.54, 0.005), { seeflaeche_km2: 1.49, hoehenlage_muem: 0, tiefe_see_m: 0 }),
  feat(30, "Zervreilasee", poly(9.13, 46.40, 0.005), { seeflaeche_km2: 1.61 }),
];
// Fiumi: prima pagina piena (200 elementi) per verificare la paginazione.
const filler = Array.from({ length: 194 }, (_, i) => feat(1000 + i, "", { type: "LineString", coordinates: [[8.5, 46.5], [8.51, 46.51]] }));
const RIVERS_P1 = [
  feat(1, "Ticino", { type: "LineString", coordinates: [[9.00, 46.15], [9.01, 46.19]] }),
  feat(2, "Ticino", { type: "LineString", coordinates: [[9.01, 46.19], [9.00, 46.25]] }),
  feat(3, "Moesa", { type: "MultiLineString", coordinates: [[[9.05, 46.25], [9.085, 46.29], [9.12, 46.33]]] }),
  // fuori dal Ticino (Grigioni) e nell'enclave: devono essere esclusi
  feat(7, "Calancasca", { type: "LineString", coordinates: [[9.13, 46.28], [9.14, 46.30], [9.15, 46.32]] }),
  feat(8, "Fiume enclave", { type: "LineString", coordinates: [[8.96, 45.95], [8.97, 45.96], [8.98, 45.97]] }),
  feat(4, "Maggia", { type: "LineString", coordinates: [[8.60, 46.32], [8.61, 46.36]] }),
  ...filler,
];
const RIVERS_P2 = [feat(5, "Verzasca", { type: "LineString", coordinates: [[8.84, 46.20], [8.85, 46.26]] }), feat(6, "Ticino", { type: "LineString", coordinates: [[8.98, 46.12], [9.00, 46.15]] })];
// Confine del Ticino simulato: rettangolo con un'enclave (come Campione d'Italia).
const TI_FEATURE = { feature: { type: "Feature", featureId: 21, id: 21, layerBodId: "ch.swisstopo.swissboundaries3d-kanton-flaeche.fill", geometry: { type: "MultiPolygon", coordinates: [[
  [[8.37, 45.85], [9.10, 45.85], [9.10, 46.60], [8.37, 46.60], [8.37, 45.85]],
  [[8.95, 45.94], [8.99, 45.94], [8.99, 45.98], [8.95, 45.98], [8.95, 45.94]],
]] } } };
const WATERS = { "ch.bafu.vec25-seen": [LAKES], "ch.bafu.vec25-gewaessernetz_2000": [RIVERS_P1, RIVERS_P2] };

async function mockNet(page, { tiles = true, search = SEARCH, leafletOk = true, waters = null, boundary = null, tlm = null, decreto = "reale", periodi = null, settori = "reale", hydro = null, hd = null, specie = "reale", meteo = null, prev = null, laghi = null, consenso = "si", insetti = null, sgeo = "reale", zgeo = "reale", tragitti = null, pesci = null, insettiCh = null } = {}) {
  // Dalla 0.25.0 l'app salva sul telefono solo dopo "Accetta": di norma i test partono con la scelta già fatta (consenso = "si");
  // null = nessuna scelta (compare l'avviso). Se il test cambia la scelta, al ricaricamento resta quella nuova.
  if (consenso) await page.addInitScript(v => { if (!localStorage.getItem("herefishy-consenso")) localStorage.setItem("herefishy-consenso", v); }, consenso);
  const calls = { tiles: [], search: [], identify: [], ti: [] };
  await page.route("**/fonts.googleapis.com/**", r => r.abort());
  await page.route("**/fonts.gstatic.com/**", r => r.abort());
  await page.route("**/leaflet.min.js", r => leafletOk ? r.fulfill({ path: path.join(leaflet, "leaflet.js"), contentType: "application/javascript" }) : r.abort());
  await page.route("**/leaflet.min.css", r => r.fulfill({ path: path.join(leaflet, "leaflet.css"), contentType: "text/css" }));
  await page.route("**/wmts.geo.admin.ch/**", r => { calls.tiles.push(r.request().url()); return tiles ? r.fulfill({ body: TILE, contentType: "image/jpeg" }) : r.abort(); });
  // File swissTLM3D preparato: assente salvo richiesta del test (così i test non dipendono dai dati del repository).
  // Testo del decreto: di norma il file reale del repository (dati ufficiali); null = non disponibile.
  await page.route("**/data/decreto-zone-protezione.json", r => decreto === "reale" ? r.fallback() : decreto === null ? r.fulfill({ status: 404, body: "" }) : r.fulfill({ json: decreto }));
  // Periodi di pesca (regolamento): assenti salvo richiesta, così i test delle versioni precedenti non dipendono dalla data di esecuzione.
  await page.route("**/data/periodi-pesca.json", r => periodi === "reale" ? r.fallback() : periodi === null ? r.fulfill({ status: 404, body: "" }) : r.fulfill({ json: periodi }));
  // Settori della patente (legenda della cartina ufficiale): di norma il file reale; null = non disponibile.
  await page.route("**/data/specie-pesca.json", r => specie === "reale" ? r.fallback() : specie === null ? r.fulfill({ status: 404, body: "" }) : r.fulfill({ json: specie }));
  // Misure MeteoSvizzera (file CSV per stazione): null = servizio non raggiungibile; oggetto { ID: "testo csv" }.
  calls.meteo = [];
  await page.route("**/data.geo.admin.ch/ch.meteoschweiz.ogd-smn/**", r => { const u = r.request().url(); calls.meteo.push(u); const id = (u.match(/ogd-smn_([a-z]+)_t_now\.csv/) || [])[1]; const c = meteo && id && meteo[id.toUpperCase()]; return c ? r.fulfill({ body: c, headers: { "access-control-allow-origin": "*", "content-type": "text/csv" } }) : r.fulfill({ status: 404, body: "" }); });
  // Confini ufficiali dei settori (0.33.0, geodato cantonale TI-035.1): di norma il file reale; null = non disponibile.
  // Tratti ufficiali delle zone di protezione (0.34.0, geodato cantonale AC-064.1): di norma il file reale; null = non disponibile.
  await page.route("**/data/zone-geo.json", r => zgeo === "reale" ? r.fallback() : zgeo === null ? r.fulfill({ status: 404, body: "" }) : r.fulfill({ json: zgeo }));
  await page.route("**/data/settori-geo.json", r => sgeo === "reale" ? r.fallback() : sgeo === null ? r.fulfill({ status: 404, body: "" }) : r.fulfill({ json: sgeo }));
  await page.route("**/data/settori-pesca.json", r => settori === "reale" ? r.fallback() : settori === null ? r.fulfill({ status: 404, body: "" }) : r.fulfill({ json: settori }));
  // Misure UFAM (GraphQL): null = servizio non raggiungibile, "vuoto" = nessuna stazione, oppure un oggetto { stazioni, live, ore, mesi }.
  calls.hydro = [];
  await page.route("**/data.bafu.admin.ch/api", r => {
    const q = JSON.parse(r.request().postData() || "{}").query || ""; calls.hydro.push(q);
    if (hydro === null) return r.fulfill({ status: 500, body: "errore" });
    const h = hydro === "vuoto" ? { stazioni: [], live: [], ore: [], mesi: [] } : hydro;
    const key = q.includes("stations(") ? ["stations", h.stazioni] : q.includes("data_live") ? ["data_live", h.live] : q.includes("data_1hour_mean") ? ["data_1hour_mean", h.ore] : ["data_1month_mean", h.mesi];
    return r.fulfill({ json: { data: { water: { observations: { [key[0]]: key[1] } } } } });
  });
  // Dati hydrodaten preparati su GitHub (ramo dati-hydrodaten): null = file assente.
  await page.route("**/raw.githubusercontent.com/**/hydrodaten-ti.json", r => hd === null ? r.fulfill({ status: 404, body: "" }) : r.fulfill({ json: hd, headers: { "access-control-allow-origin": "*" } }));
  // Temperature dei laghi Alplakes preparate su GitHub (ramo dati-laghi): null = file assente.
  calls.laghi = [];
  await page.route("**/raw.githubusercontent.com/**/laghi-ti.json", r => { calls.laghi.push(r.request().url()); return laghi === null ? r.fulfill({ status: 404, body: "" }) : r.fulfill({ json: laghi, headers: { "access-control-allow-origin": "*" } }); });
  // Previsioni MeteoSvizzera preparate su GitHub (ramo dati-previsioni): null = file assente.
  calls.prev = [];
  await page.route("**/raw.githubusercontent.com/**/previsioni-ti.json", r => { calls.prev.push(r.request().url()); return prev === null ? r.fulfill({ status: 404, body: "" }) : r.fulfill({ json: prev, headers: { "access-control-allow-origin": "*" } }); });
  // Insetti d'acqua da GBIF (0.26.0): assenti salvo richiesta; "reale" = file del repository; oggetto = file simulato.
  // 0.63.0: tragitti in auto verso gli sportelli; di norma assenti (ordine in linea d'aria), "reale" = file del repository
  // 0.66.0: ritrovamenti dei pesci; di norma assenti (niente filtro per presenza), "reale" = file del repository
  await page.route("**/data/pesci-ti.json", r => pesci === "reale" ? r.fallback() : pesci === null ? r.fulfill({ status: 404, body: "" }) : r.fulfill({ json: pesci }));
  await page.route("**/data/tragitti-ti.json", r => tragitti === "reale" ? r.fallback() : tragitti === null ? r.fulfill({ status: 404, body: "" }) : r.fulfill({ json: tragitti }));
  await page.route("**/data/insetti-ti.json", r => insetti === "reale" ? r.fallback() : insetti === null ? r.fulfill({ status: 404, body: "" }) : r.fulfill({ json: insetti }));
  // 0.86.0: periodo di volo in tutta la Svizzera; di base assente, così i test non dipendono dal file generato da GBIF.
  await page.route("**/data/insetti-ch.json", r => insettiCh === "reale" ? r.fallback() : insettiCh === null ? r.fulfill({ status: 404, body: "" }) : r.fulfill({ json: insettiCh }));
  await page.route("**/data/acque-ti.json", r => tlm === null ? r.fulfill({ status: 404, body: "" }) : typeof tlm === "string" ? r.fulfill({ body: tlm, contentType: "application/json" }) : r.fulfill({ json: tlm }));
  await page.route("**/api3.geo.admin.ch/**", r => {
    const u = r.request().url();
    if (u.includes("/MapServer/ch.swisstopo.swissboundaries3d-kanton-flaeche.fill/21")) {
      calls.ti.push(u);
      if (boundary === "error") return r.fulfill({ status: 500, body: "errore" });
      return r.fulfill({ json: TI_FEATURE });
    }
    if (u.includes("/identify")) {
      calls.identify.push(u);
      if (waters === "error") return r.fulfill({ status: 500, body: "errore" });
      const q = new URL(u).searchParams, layer = q.get("layers").replace("all:", ""), off = +q.get("offset");
      const pages = (waters || WATERS)[layer] || [[]];
      return r.fulfill({ json: { results: pages[off / 200] || [] } });
    }
    calls.search.push(u);
    return r.fulfill({ json: search });
  });
  return calls;
}

async function open(page, opts) {
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  const calls = await mockNet(page, opts);
  await page.goto("/");
  if (!(opts && opts.soloFiltri)) await avvia(page);
  await page.locator(opts && opts.soloFiltri ? "#vai" : "#pname").waitFor();
  return { errors, calls };
}

// Dalla 0.24.0 carta, elenco e diario compaiono dopo "Andiamo a pesca!". Per i test che usano sia i filtri sia i
// risultati si preme il pulsante e poi "Cambia i filtri": tutto resta visibile, come quando l'utente cambia un filtro.
async function avvia(page) {
  await page.locator("#vai").click();
  await page.locator("#cambia").click();
  await apriElenco(page);
}
// Dalla 0.32.0 le sezioni Laghi e Fiumi dell'elenco sono chiuse: i test le aprono, tranne quelli che le provano chiuse.
async function apriElenco(page) {
  for (const id of ["#tltog", "#trtog"]) { const b = page.locator(id); if (await b.getAttribute("aria-expanded") !== "true") await b.click(); }
  await page.evaluate(() => scrollTo(0, 0)); // il clic fa scorrere la pagina: si torna in cima come prima
}

module.exports = { mockNet, open, avvia, apriElenco, SEARCH, WATERS, feat, poly };
