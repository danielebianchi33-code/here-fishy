#!/usr/bin/env node
// Genera data/acque-ti.json: corsi d'acqua con nome della rete idrografica swissTLM3D in territorio ticinese.
// Fonte: geo.admin.ch (swisstopo), livello ch.swisstopo.swisstlm3d-gewaessernetz, servizio identify.
// Codici "objektart" (scelta di DaDo: etichette del servizio geo.admin + definizioni del catalogo swissTLM3D 2.4): vedi CODICI sotto.
// Si tengono i corsi d'acqua (4) e i laghi (101) con nome. Gira raramente (a mano da GitHub Actions) e rispetta il fair use.
const fs = require("fs"), path = require("path");
const API = process.env.API_BASE || "https://api3.geo.admin.ch";
const OUT = process.env.OUT || path.join(__dirname, "..", "data", "acque-ti.json");
const DELAY = +(process.env.DELAY_MS ?? 3000);          // ~20 richieste al minuto
const LAYER = "ch.swisstopo.swisstlm3d-gewaessernetz";
const BBOX = { w: 8.37, s: 45.82, e: 9.18, n: 46.63 };   // riquadro del confine cantonale, arrotondato verso l'esterno
const CELL = +(process.env.CELL ?? 0.05);                 // celle di ~4–5 km per pagine brevi
const PAGE = 200;
const CAT = "swissTLM3D 2.4 Objektkatalog (swisstopo, 02/2026), classi 8.1 e 8.2: https://www.swisstopo.admin.ch/dam/de/sd-web/A3kQ2dAgenqG/2026-02%20swissTLM3D%202.4%20OK-DE.pdf";
const SRV = "scheda htmlPopup di geo.admin (lang=it) del livello ch.swisstopo.swisstlm3d-gewaessernetz";
// Etichette: dal servizio. Definizioni: dal catalogo (testo tedesco tradotto in italiano per comodità; fa fede l'originale).
const CODICI = {
  4: { tipo: "corso", etichetta: "Corso d'acqua", fonte_etichetta: SRV, definizione: "Ruscello o fiume in cui l'acqua scorre per la maggior parte dell'anno; lunghezza minima circa 100 m (orig.: \"Bach oder Fluss, in dem während dem grössten Teil des Jahres Wasser fliesst\").", fonte_definizione: CAT + " (TLM_FLIESSGEWAESSER, Objektart 4 Fliessgewaesser)" },
  7: { tipo: null, etichetta: "Grondala asciutta", fonte_etichetta: SRV, definizione: "Canale in cui per la maggior parte dell'anno non scorre acqua; può portarne temporaneamente dopo temporali o con il disgelo (orig.: Trockenrinne). Escluso.", fonte_definizione: CAT + " (TLM_FLIESSGEWAESSER, Objektart 7 Trockenrinne)" },
  101: { tipo: "lago", etichetta: "Lago", fonte_etichetta: SRV, definizione: "Nel catalogo i laghi sono la classe TLM_STEHENDES_GEWAESSER, Objektart 1 See (riva di almeno 50 m). Il catalogo non documenta il codice 101: la corrispondenza viene dall'etichetta del servizio.", fonte_definizione: CAT + " (TLM_STEHENDES_GEWAESSER)" },
};
const UA = "HereFishy-data-build (+https://github.com/danielebianchi33-code/here-fishy)";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let nreq = 0;

async function get(url) {
  for (let t = 1; ; t++) {
    if (nreq++) await sleep(DELAY);
    const r = await fetch(url, { headers: { "User-Agent": UA } });
    if (r.ok) return r.json();
    if (r.status === 403) throw new Error("403 da geo.admin: interrotto come richiesto dalle regole di fair use");
    if (t >= 5) throw new Error(`HTTP ${r.status} su ${url}`);
    await sleep(DELAY * 2 ** t);   // 429 o errori temporanei: attesa esponenziale
  }
}

async function boundary() {
  const j = await get(`${API}/rest/services/api/MapServer/ch.swisstopo.swissboundaries3d-kanton-flaeche.fill/21?geometryFormat=geojson&sr=4326&returnGeometry=true`);
  const g = j && j.feature && j.feature.geometry;
  if (!g || !/Polygon/.test(g.type)) throw new Error("confine del Ticino non valido");
  return (g.type === "Polygon" ? [g.coordinates] : g.coordinates).map(rs => {
    let w = 180, e = -180, s = 90, n = -90;
    rs[0].forEach(([x, y]) => { w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y); });
    return { rs, w, e, s, n };
  });
}
function inside(P, x, y) {
  for (const p of P) {
    if (x < p.w || x > p.e || y < p.s || y > p.n) continue;
    let c = false;
    for (const r of p.rs) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const a = r[i], b = r[j];
      if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    if (c) return true;
  }
  return false;
}
// Douglas-Peucker in metri approssimati (tolleranza 10 m), coordinate a 5 decimali (~1 m).
function simplify(pts, tol = 10) {
  if (pts.length < 3) return pts;
  const k = Math.cos(pts[0][1] * Math.PI / 180) * 111320, m = 110570;
  const d = (p, a, b) => {
    const ax = a[0] * k, ay = a[1] * m, bx = b[0] * k, by = b[1] * m, px = p[0] * k, py = p[1] * m;
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
    let u = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0; u = Math.max(0, Math.min(1, u));
    return Math.hypot(px - ax - u * dx, py - ay - u * dy);
  };
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [i, j] = st.pop(); let md = 0, mi = -1;
    for (let q = i + 1; q < j; q++) { const v = d(pts[q], pts[i], pts[j]); if (v > md) { md = v; mi = q; } }
    if (md > tol) { keep[mi] = 1; st.push([i, mi], [mi, j]); }
  }
  return pts.filter((_, i) => keep[i]);
}
const r5 = c => [Math.round(c[0] * 1e5) / 1e5, Math.round(c[1] * 1e5) / 1e5];

(async () => {
  const P = await boundary();
  const seen = new Set(), codes = {}, byName = new Map();
  let cells = 0;
  for (let x = BBOX.w; x < BBOX.e; x += CELL) for (let y = BBOX.s; y < BBOX.n; y += CELL) {
    const box = [x, y, Math.min(x + CELL, BBOX.e), Math.min(y + CELL, BBOX.n)].map(v => +v.toFixed(5));
    // salta le celle completamente fuori dal Ticino (nessun angolo né centro dentro e nessun vertice del confine dentro)
    const pts = [[box[0], box[1]], [box[2], box[1]], [box[0], box[3]], [box[2], box[3]], [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2]];
    const touch = pts.some(p => inside(P, p[0], p[1])) || P.some(p => p.rs[0].some(([a, b]) => a >= box[0] && a <= box[2] && b >= box[1] && b <= box[3]));
    if (!touch) continue;
    cells++;
    for (let off = 0; ; off += PAGE) {
      const j = await get(`${API}/rest/services/api/MapServer/identify?geometryType=esriGeometryEnvelope&geometry=${box.join(",")}&geometryFormat=geojson&layers=all:${LAYER}&sr=4326&tolerance=0&returnGeometry=true&limit=${PAGE}&offset=${off}&lang=it`);
      const res = Array.isArray(j && j.results) ? j.results : [];
      for (const f of res) {
        const id = f.featureId ?? f.id; if (seen.has(id)) continue; seen.add(id);
        const p = f.properties || f.attributes || {};
        codes[p.objektart] = (codes[p.objektart] || 0) + 1;
        const name = typeof p.name === "string" ? p.name.trim() : "";
        const tipo = CODICI[p.objektart] && CODICI[p.objektart].tipo;
        if (!tipo || !name || !f.geometry) continue;
        const g = f.geometry;
        // linee: tratti con il punto centrale in Ticino; poligoni (laghi): almeno un punto della riva in Ticino
        const ls = g.type === "LineString" ? [g.coordinates] : g.type === "MultiLineString" ? g.coordinates : [];
        const ps = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
        const key = tipo + "|" + name + "|" + (p.gwl_nr || "");
        const entry = () => { if (!byName.has(key)) byName.set(key, { t: tipo, n: name, g: p.gwl_nr || null, l: [], p: [] }); return byName.get(key); };
        for (const l of ls) {
          const mid = l[Math.floor(l.length / 2)];
          if (mid && inside(P, mid[0], mid[1])) entry().l.push(simplify(l).map(r5));
        }
        for (const rs of ps) {
          if (rs[0] && rs[0].some(c => inside(P, c[0], c[1]))) entry().p.push(rs.map(r => simplify(r).map(r5)));
        }
      }
      process.stdout.write(`\rcelle ${cells}, richieste ${nreq}, tratti ${seen.size}, corsi con nome ${byName.size}   `);
      if (res.length < PAGE) break;
    }
  }
  const out = {
    fonte: "swisstopo swissTLM3D, rete idrografica (ch.swisstopo.swisstlm3d-gewaessernetz) via geo.admin.ch; confine swissBOUNDARIES3D",
    licenza: "Dati liberi swisstopo (OGD), citare © swisstopo",
    generato: new Date().toISOString().slice(0, 10),
    criteri: "objektart 4 (corsi d'acqua) e 101 (laghi) con nome; linee con punto centrale in Ticino, laghi con almeno un punto della riva in Ticino; semplificati a 10 m",
    codici: CODICI,
    codici_trovati: codes,
    acque: [...byName.values()].map(e => { const o = { t: e.t, n: e.n, g: e.g }; if (e.l.length) o.l = e.l; if (e.p.length) o.p = e.p; return o; }).sort((a, b) => a.n.localeCompare(b.n, "it")),
  };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(out));
  console.log(`\nscritto ${OUT}: ${out.acque.filter(a => a.t === "corso").length} corsi d'acqua e ${out.acque.filter(a => a.t === "lago").length} laghi, ${(fs.statSync(OUT).size / 1024).toFixed(0)} KB, ${nreq} richieste`);
})().catch(e => { console.error("\nERRORE:", e.message); process.exit(1); });
