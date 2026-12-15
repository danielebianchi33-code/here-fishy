#!/usr/bin/env node
// Confini ufficiali dei settori di pesca dal geoservizio WFS del Cantone Ticino (strato TI-035.1, "Settori di pesca - Settori").
// Uso concesso da CCGeo (risposta del 15.12.2026 alla richiesta di DaDo): condizioni di utilizzo cantonali,
// citazione della fonte obbligatoria e "fair use". Si fanno due sole richieste, a mano, quando cambiano i settori.
// Scrive data/settori-geo.json: poligoni semplificati (circa 10 m) con codice, nome, tipo e osservazioni ufficiali.
// Il telefono legge solo questo file dal sito dell'app: non contatta il Cantone.
// Controllo: per ogni tratto dello strato "Settori di pesca - Fiumi" il punto centrale deve cadere nel settore del suo codice.
const fs = require("fs"), path = require("path");
const OUT = path.join(__dirname, "..", "data", "settori-geo.json");
const WFS = "https://wfs.geo.ti.ch/service";
const UA = "HereFishy/1.0 (+https://github.com/danielebianchi33-code/here-fishy)";
const url = t => `${WFS}?SERVICE=WFS&VERSION=1.1.0&REQUEST=GetFeature&TYPENAME=${t}&OUTPUTFORMAT=application/vnd.geo%2Bjson&SRSNAME=EPSG:4326`;
const TOLL = 10; // metri
async function get(t) {
  const r = await fetch(url(t), { headers: { "User-Agent": UA } });
  if (!r.ok) throw new Error(t + " HTTP " + r.status);
  const j = await r.json();
  if (!j || !Array.isArray(j.features) || !j.features.length) throw new Error(t + ": nessun elemento");
  return j.features;
}
// Douglas-Peucker in metri (proiezione locale), poi 5 decimali (circa 1 m).
function semplifica(pts) {
  if (pts.length < 5) return pts;
  const k = Math.cos(46.3 * Math.PI / 180), X = p => p[0] * 111320 * k, Y = p => p[1] * 110570;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(); let m = -1, dm = 0;
    const ax = X(pts[a]), ay = Y(pts[a]), bx = X(pts[b]), by = Y(pts[b]), dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    for (let i = a + 1; i < b; i++) {
      const px = X(pts[i]), py = Y(pts[i]);
      let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(px - ax - t * dx, py - ay - t * dy);
      if (d > dm) { dm = d; m = i; }
    }
    if (m > 0 && dm > TOLL) { keep[m] = 1; st.push([a, m], [m, b]); }
  }
  const out = pts.filter((_, i) => keep[i]).map(p => [+p[0].toFixed(5), +p[1].toFixed(5)]);
  return out.length >= 4 ? out : pts.map(p => [+p[0].toFixed(5), +p[1].toFixed(5)]);
}
function dentro(x, y, poly) {
  let c = false;
  for (const r of poly) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > y) != (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; }
  return c;
}
async function main() {
  const set = await get("ti_035_1_v1_0_settori_pesca_settori");
  const settori = set.map(f => {
    const p = f.properties || {}, g = f.geometry;
    if (!g || !/Polygon/.test(g.type)) throw new Error("geometria mancante: " + p.codice);
    const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
    return {
      codice: String(p.codice), affluenti: p.codice_affluente ? String(p.codice_affluente) : null, nome: p.nome || null,
      tipo: p.tipo_alias || null, osservazioni: p.osservazioni || null,
      p: polys.map(rs => rs.map(semplifica))
    };
  });
  // Controllo con lo strato dei tratti di fiume.
  const fiu = await get("ti_035_1_v1_0_settori_pesca_fiumi");
  const perCod = new Map();
  for (const s of settori) for (const c of [s.codice, s.affluenti]) if (c) perCod.set(c, s);
  let ok = 0, no = 0, senza = 0;
  for (const f of fiu) {
    const c = f.properties && f.properties.codice, s = perCod.get(c), g = f.geometry;
    if (!s || !g) { senza++; continue; }
    const l = g.type === "LineString" ? g.coordinates : g.coordinates[0], m = l[Math.floor(l.length / 2)];
    if (s.p.some(pl => dentro(m[0], m[1], pl))) ok++; else no++;
  }
  const out = {
    titolo: "Settori di pesca del Cantone Ticino (geodato TI-035.1)",
    fonte: "Fonte: Amministrazione cantonale – Canton Ticino",
    servizio: WFS,
    strato: "ti_035_1_v1_0_settori_pesca_settori",
    condizioni: "https://m4.ti.ch/fileadmin/DT/temi/geoportale_ticino/documenti/Condizioni_utilizzo_igdac_generali_24.05.2022.pdf",
    permesso: "Uso concesso da CCGeo (Ufficio della geomatica) il 15.12.2026: condizioni di utilizzo cantonali, citazione della fonte e fair use.",
    generato: new Date().toISOString(),
    semplificazione_m: TOLL,
    controllo_fiumi: { tratti: fiu.length, nel_settore: ok, fuori: no, senza_settore: senza },
    settori
  };
  fs.writeFileSync(OUT, JSON.stringify(out));
  console.log(`settori ${settori.length}; tratti di fiume nel loro settore ${ok}/${ok + no} (senza settore ${senza}); ${fs.statSync(OUT).size} byte`);
}
main().catch(e => { console.error(e.message); process.exit(1); });
