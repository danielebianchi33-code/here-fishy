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

async function mockNet(page, { tiles = true, search = SEARCH, leafletOk = true } = {}) {
  const calls = { tiles: [], search: [] };
  await page.route("**/fonts.googleapis.com/**", r => r.abort());
  await page.route("**/fonts.gstatic.com/**", r => r.abort());
  await page.route("**/leaflet.min.js", r => leafletOk ? r.fulfill({ path: path.join(leaflet, "leaflet.js"), contentType: "application/javascript" }) : r.abort());
  await page.route("**/leaflet.min.css", r => r.fulfill({ path: path.join(leaflet, "leaflet.css"), contentType: "text/css" }));
  await page.route("**/wmts.geo.admin.ch/**", r => { calls.tiles.push(r.request().url()); return tiles ? r.fulfill({ body: TILE, contentType: "image/jpeg" }) : r.abort(); });
  await page.route("**/api3.geo.admin.ch/**", r => { calls.search.push(r.request().url()); return r.fulfill({ json: search }); });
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

module.exports = { mockNet, open, SEARCH };
