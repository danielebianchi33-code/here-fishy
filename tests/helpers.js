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
];
// Fiumi: prima pagina piena (200 elementi) per verificare la paginazione.
const filler = Array.from({ length: 196 }, (_, i) => feat(1000 + i, "", { type: "LineString", coordinates: [[8.5, 46.5], [8.51, 46.51]] }));
const RIVERS_P1 = [
  feat(1, "Ticino", { type: "LineString", coordinates: [[9.00, 46.15], [9.01, 46.19]] }),
  feat(2, "Ticino", { type: "LineString", coordinates: [[9.01, 46.19], [9.00, 46.25]] }),
  feat(3, "Moesa", { type: "MultiLineString", coordinates: [[[9.05, 46.25], [9.12, 46.33]]] }),
  feat(4, "Maggia", { type: "LineString", coordinates: [[8.60, 46.32], [8.61, 46.36]] }),
  ...filler,
];
const RIVERS_P2 = [feat(5, "Verzasca", { type: "LineString", coordinates: [[8.84, 46.20], [8.85, 46.26]] }), feat(6, "Ticino", { type: "LineString", coordinates: [[8.98, 46.12], [9.00, 46.15]] })];
const WATERS = { "ch.bafu.vec25-seen": [LAKES], "ch.bafu.vec25-gewaessernetz_2000": [RIVERS_P1, RIVERS_P2] };

async function mockNet(page, { tiles = true, search = SEARCH, leafletOk = true, waters = null } = {}) {
  const calls = { tiles: [], search: [], identify: [] };
  await page.route("**/fonts.googleapis.com/**", r => r.abort());
  await page.route("**/fonts.gstatic.com/**", r => r.abort());
  await page.route("**/leaflet.min.js", r => leafletOk ? r.fulfill({ path: path.join(leaflet, "leaflet.js"), contentType: "application/javascript" }) : r.abort());
  await page.route("**/leaflet.min.css", r => r.fulfill({ path: path.join(leaflet, "leaflet.css"), contentType: "text/css" }));
  await page.route("**/wmts.geo.admin.ch/**", r => { calls.tiles.push(r.request().url()); return tiles ? r.fulfill({ body: TILE, contentType: "image/jpeg" }) : r.abort(); });
  await page.route("**/api3.geo.admin.ch/**", r => {
    const u = r.request().url();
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
  await page.locator("#pname").waitFor();
  return { errors, calls };
}

module.exports = { mockNet, open, SEARCH, WATERS, feat, poly };
