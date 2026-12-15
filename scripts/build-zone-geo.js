#!/usr/bin/env node
// Tratti delle zone di protezione dal geoservizio WFS del Cantone Ticino (geodato AC-064.1, "Zone di protezione ittica").
// Uso concesso da CCGeo (15.12.2026): condizioni di utilizzo cantonali, citazione della fonte e "fair use".
// Due sole richieste (linee e poligoni), a mano. Scrive data/zone-geo.json con le zone dove la pesca è vietata
// (art. 2, 3 e 4 del decreto 2025–2030), ognuna legata al suo punto del decreto (data/decreto-zone-protezione.json).
// Le zone di solo divieto delle reti (art. 5 e porti) non servono al pescatore con la canna e non si tengono.
// Per l'art. 7 del decreto fanno stato le descrizioni ufficiali: la rappresentazione grafica è consultiva.
const fs = require("fs"), path = require("path");
const DATA = path.join(__dirname, "..", "data");
const OUT = path.join(DATA, "zone-geo.json");
const WFS = "https://wfs.geo.ti.ch/service";
const UA = "HereFishy/1.0 (+https://github.com/danielebianchi33-code/here-fishy)";
const url = t => `${WFS}?SERVICE=WFS&VERSION=1.1.0&REQUEST=GetFeature&TYPENAME=${t}&OUTPUTFORMAT=application/vnd.geo%2Bjson&SRSNAME=EPSG:4326`;
const TOLL = 3; // metri
async function get(t) {
  const r = await fetch(url(t), { headers: { "User-Agent": UA } });
  if (!r.ok) throw new Error(t + " HTTP " + r.status);
  const j = await r.json();
  if (!j || !Array.isArray(j.features) || !j.features.length) throw new Error(t + ": nessun elemento");
  return j.features;
}
function semplifica(pts, chiuso) {
  const k = Math.cos(46.3 * Math.PI / 180), X = p => p[0] * 111320 * k, Y = p => p[1] * 110570;
  const r5 = p => [+p[0].toFixed(5), +p[1].toFixed(5)];
  if (pts.length < (chiuso ? 5 : 3)) return pts.map(r5);
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(); let m = -1, dm = 0;
    const ax = X(pts[a]), ay = Y(pts[a]), dx = X(pts[b]) - ax, dy = Y(pts[b]) - ay, l2 = dx * dx + dy * dy;
    for (let i = a + 1; i < b; i++) {
      const px = X(pts[i]), py = Y(pts[i]);
      let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(px - ax - t * dx, py - ay - t * dy);
      if (d > dm) { dm = d; m = i; }
    }
    if (m > 0 && dm > TOLL) { keep[m] = 1; st.push([a, m], [m, b]); }
  }
  const out = pts.filter((_, i) => keep[i]).map(r5);
  return chiuso && out.length < 4 ? pts.map(r5) : out;
}
function dentro(x, y, poly) {
  let c = false;
  for (const r of poly) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > y) != (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; }
  return c;
}
// Lago della zona dai confini ufficiali dei settori: V = Verbano; CN, CS, GA e T = Ceresio.
const SG = JSON.parse(fs.readFileSync(path.join(DATA, "settori-geo.json"), "utf8")).settori;
const LAGO = { V: "Verbano", CN: "Ceresio", CS: "Ceresio", GA: "Ceresio", T: "Ceresio" };
function lagoDi(punti) {
  const n = {};
  for (const [x, y] of punti) for (const s of SG) if (LAGO[s.codice] && s.p.some(pl => dentro(x, y, pl))) n[LAGO[s.codice]] = (n[LAGO[s.codice]] || 0) + 1;
  const k = Object.keys(n).sort((a, b) => n[b] - n[a]);
  return k[0] || null;
}
const norm = t => String(t).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[’']/g, "'");
const parole = t => norm(t).split(/[^a-z0-9]+/).filter(w => w.length > 3);
async function main() {
  const DZ = JSON.parse(fs.readFileSync(path.join(DATA, "decreto-zone-protezione.json"), "utf8")).punti;
  const feat = [...await get("ac_064_1_v1_0_zone_protezione_ittica_linee"), ...await get("ac_064_1_v1_0_zone_protezione_ittica_poligoni")];
  const zone = [], scarti = [];
  for (const f of feat) {
    const p = f.properties || {}, g = f.geometry, tc = p.tipologia_corta || "";
    if (!g) continue; // ogni zona sta in uno solo dei due strati: nell'altro ha geometria vuota
    if (/reti/.test(tc)) continue;
    const linee = g.type === "LineString" ? [g.coordinates] : g.type === "MultiLineString" ? g.coordinates : null;
    const poli = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : null;
    const tutti = (linee || poli.flat()).flat();
    let art, cpv = null;
    if (/corsi d'acqua/.test(tc)) art = 2; else if (/laghi Verbano e Ceresio/.test(tc)) art = 3; else if (/temporanee/.test(tc)) art = 4;
    else { scarti.push(p.nome_zona_protezione + ": tipologia sconosciuta"); continue; }
    if (art > 2) { const l = lagoDi(tutti); cpv = l === "Verbano" ? 1 : l === "Ceresio" ? 2 : null; }
    const id = `art${art}${cpv ? "-cpv" + cpv : ""}-${p.numero_zona_protezione}`;
    const d = DZ.find(x => x.id === id);
    // controllo: il nome della zona deve comparire nel testo del punto del decreto (almeno una parola lunga in comune)
    if (!d || !parole(p.nome_zona_protezione).some(w => parole(d.testo).includes(w))) { scarti.push(`${p.nome_zona_protezione} (${id}): nessun punto del decreto corrispondente`); continue; }
    zone.push({
      id, nome: p.nome_zona_protezione, tipologia: p.tipologia_completa || tc, in_vigore_dal: String(p.in_vigore_dal || "").slice(0, 10),
      ...(linee ? { l: linee.map(l => semplifica(l, false)) } : { p: poli.map(pl => pl.map(r => semplifica(r, true))) })
    });
  }
  const id = new Set(zone.map(z => z.id)), senza = DZ.filter(d => /^art[234]/.test(d.id) && !id.has(d.id)).map(d => d.id);
  const out = {
    titolo: "Zone di protezione ittica del Cantone Ticino (geodato AC-064.1)",
    fonte: "Fonte: Amministrazione cantonale – Canton Ticino",
    servizio: WFS,
    strati: ["ac_064_1_v1_0_zone_protezione_ittica_linee", "ac_064_1_v1_0_zone_protezione_ittica_poligoni"],
    condizioni: "https://m4.ti.ch/fileadmin/DT/temi/geoportale_ticino/documenti/Condizioni_utilizzo_igdac_generali_24.05.2022.pdf",
    permesso: "Uso concesso da CCGeo (Ufficio della geomatica) il 15.12.2026: condizioni di utilizzo cantonali, citazione della fonte e fair use.",
    avviso: "Per i limiti delle zone di protezione fanno stato le descrizioni ufficiali del decreto (art. 7): il disegno sulla carta è indicativo.",
    generato: new Date().toISOString(),
    semplificazione_m: TOLL,
    punti_senza_tratto: senza,
    scarti,
    zone
  };
  fs.writeFileSync(OUT, JSON.stringify(out));
  console.log(`zone ${zone.length}; punti del decreto senza tratto: ${senza.join(", ") || "nessuno"}; scarti: ${scarti.length}\n${scarti.join("\n")}\n${fs.statSync(OUT).size} byte`);
}
main().catch(e => { console.error(e.message); process.exit(1); });
