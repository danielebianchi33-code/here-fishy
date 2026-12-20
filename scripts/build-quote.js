#!/usr/bin/env node
// Quota dei corsi d'acqua swissTLM3D del Ticino (data/acque-ti.json), richiesta di DaDo del 20.12.2026 per il periodo di
// raccolta IBCH per fascia di quota. Si legge, punto per punto, il modello del terreno swissALTIRegio di swisstopo
// (10 m, file COG su data.geo.admin.ch): solo i blocchi del file che contengono i punti dei fiumi, con richieste a pezzi
// (HTTP range), niente servizi interrogati punto per punto. Il telefono non contatta swisstopo: legge data/quote-acque.json.
// Uso: node scripts/build-quote.js   (dietro il proxy: NODE_USE_ENV_PROXY=1)
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const COG = "https://data.geo.admin.ch/ch.swisstopo.swissaltiregio/swissaltiregio/swissaltiregio_2056_5728.tif";
// Riferimento di fonte obbligatorio per le edizioni dal 2025, parola per parola dalla pagina swisstopo del prodotto (20.12.2026).
const CITAZIONE = "Bundesamt für Landestopografie swisstopo; Tarquini S., I. Isola, M. Favalli, A. Battistini, G. Dotta (2023). TINITALY, a digital elevation model of Italy with a 10 meters cell size (Version 1.1). Istituto Nazionale di Geofisica e Vulcanologia (INGV). https://doi.org/10.13127/tinitaly/1.1; DGM Österreich, geoland.at; DGM1, Bayerische Vermessungsverwaltung – www.geodaten.bayern.de; DGM 1 Baden-Württemberg: LGL, www.lgl-bw.de, dl-de/by-2-0”; RGEAlti, Institut National de l’information géographique et forestière, données originales tétéchargées sur https://geoservices.ign.fr/rgealti#telechargement5m, mise à jour du juillet 2023";
const ACQUE = path.join(__dirname, "..", "data", "acque-ti.json"), OUT = path.join(__dirname, "..", "data", "quote-acque.json");

// WGS84 → LV95 con le formule approssimate pubblicate da swisstopo (precisione di circa 1 m), come in storico-lungo.js.
function lv95(lat, lon) {
  const p = (lat * 3600 - 169028.66) / 10000, l = (lon * 3600 - 26782.5) / 10000;
  return [2600072.37 + 211455.93 * l - 10938.51 * l * p - 0.36 * l * p * p - 44.54 * l ** 3,
          1200147.07 + 308807.95 * p + 3745.25 * l * l + 76.63 * p * p - 194.56 * l * l * p + 119.79 * p ** 3];
}

(async () => {
  const { fromUrl } = await import("geotiff");
  const raw = fs.readFileSync(ACQUE);
  const A = JSON.parse(raw).acque;
  const tif = await fromUrl(COG), im = await tif.getImage();
  const [x0, , , y1] = im.getBoundingBox(), [rx, ry] = im.getResolution(), W = im.getWidth(), H = im.getHeight();
  const tw = im.getTileWidth(), th = im.getTileHeight(), nd = im.getGDALNoData();
  // Punti di tutti i fiumi raggruppati per blocco del file.
  const blocchi = new Map(), z = A.map(a => a.t === "lago" || !Array.isArray(a.l) ? null : a.l.map(l => l.map(() => null)));
  A.forEach((a, i) => { if (!z[i]) return; a.l.forEach((l, j) => l.forEach(([lon, lat], k) => {
    const [e, n] = lv95(lat, lon), px = Math.floor((e - x0) / rx), py = Math.floor((n - y1) / ry);
    if (px < 0 || py < 0 || px >= W || py >= H) return;
    const key = Math.floor(px / tw) + "," + Math.floor(py / th);
    if (!blocchi.has(key)) blocchi.set(key, []);
    blocchi.get(key).push([i, j, k, px, py]);
  })); });
  let n = 0;
  for (const [key, pts] of blocchi) {
    const [bx, by] = key.split(",").map(Number), win = [bx * tw, by * th, Math.min(W, (bx + 1) * tw), Math.min(H, (by + 1) * th)];
    let r;
    for (let t = 1; ; t++) { try { r = (await im.readRasters({ window: win }))[0]; break; } catch (e) { if (t >= 4) throw e; await new Promise(s => setTimeout(s, 2000 * t)); } }
    const w = win[2] - win[0];
    for (const [i, j, k, px, py] of pts) { const v = r[(py - win[1]) * w + (px - win[0])]; if (Number.isFinite(v) && v !== nd && v > -100 && v < 5000) z[i][j][k] = Math.round(v); }
    if (++n % 50 === 0) console.log(`${n}/${blocchi.size} blocchi`);
  }
  const out = {
    formato: 1,
    titolo: "Quota dei punti dei corsi d'acqua swissTLM3D del Ticino",
    fonte: "swissALTIRegio, modello digitale del terreno a 10 m, © swisstopo",
    url: "https://www.swisstopo.admin.ch/it/modello-altimetrico-swissaltiregio",
    file: COG,
    licenza: "swisstopo: «swissALTIRegio può essere utilizzato, distribuito e reso accessibile. Inoltre, può essere arricchito, trattato e anche utilizzato a fini commerciali. Il riferimento alla fonte è obbligatorio.» (pagina del prodotto, letta il 20.12.2026)",
    citazione: CITAZIONE,
    generato: new Date().toISOString(),
    acque_sha256: crypto.createHash("sha256").update(raw).digest("hex"),
    nota: "z[i] corrisponde a acque[i] di data/acque-ti.json (stesso ordine, stesse linee e punti); null per i laghi. Quota del terreno nella cella di 10 m del punto, arrotondata al metro; null se manca. Da rigenerare quando cambia data/acque-ti.json.",
    z
  };
  fs.writeFileSync(OUT, JSON.stringify(out));
  const tot = z.flat(2).filter(v => v !== null && v !== undefined).length;
  console.log(`Scritto ${OUT}: ${blocchi.size} blocchi, ${tot} punti con quota`);
})().catch(e => { console.error(e); process.exit(1); });
