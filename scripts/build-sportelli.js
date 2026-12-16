#!/usr/bin/env node
// 0.42.0 (richiesta di DaDo): sportelli della patente in ordine di distanza dal punto di partenza.
// - Comuni del Ticino: confini ufficiali swissBOUNDARIES3D (swisstopo, data.geo.admin.ch), strato HOHEITSGEBIET,
//   OBJEKTART "Gemeindegebiet" e KANTONSNUM 21. Nessuna fonte ufficiale dà gli indirizzi delle Cancellerie:
//   l'app ordina i Comuni per distanza dal loro territorio (scelta proposta a DaDo).
// - Uffici turistici: posizione dell'indirizzo ufficiale (elenco 2026 del Cantone) nel registro ufficiale degli
//   indirizzi degli edifici (swisstopo, amtliches Gebäudeadressverzeichnis). Dove il numero civico non c'è
//   nel registro si usa la via, e il file lo dice nel campo "precisione".
// Uso, a mano, con i file già scaricati e decompressi da data.geo.admin.ch:
//   node scripts/build-sportelli.js <cartella shp swissBOUNDARIES3D> <csv indirizzi solo TI>
// Scrive data/comuni-ti.json e aggiunge "pos" ai punti di data/patente-pesca.json. Il telefono non contatta nessuno.
const fs = require("fs"), path = require("path");
const [, , SHP, CSV] = process.argv;
if (!SHP || !CSV) { console.error("uso: node scripts/build-sportelli.js <cartella shp> <csv indirizzi TI>"); process.exit(1); }
const TOLL = 40; // metri

// LV95 -> WGS84, formule approssimate di swisstopo (errore < 1 m).
function wgs(e, n) {
  const y = (e - 2600000) / 1e6, x = (n - 1200000) / 1e6;
  const lo = 2.6779094 + 4.728982 * y + 0.791484 * y * x + 0.1306 * y * x * x - 0.0436 * y * y * y;
  const la = 16.9023892 + 3.238272 * x - 0.270978 * y * y - 0.002528 * x * x - 0.0447 * y * y * x - 0.0140 * x * x * x;
  return [+(lo * 100 / 36).toFixed(5), +(la * 100 / 36).toFixed(5)];
}
// Douglas-Peucker in metri sulle coordinate LV95.
function semplifica(p) {
  if (p.length < 5) return p;
  const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1; const st = [[0, p.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(); let m = -1, dm = 0; const [ax, ay] = p[a], [bx, by] = p[b], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    for (let i = a + 1; i < b; i++) { let t = l2 ? ((p[i][0] - ax) * dx + (p[i][1] - ay) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t)); const d = Math.hypot(p[i][0] - ax - t * dx, p[i][1] - ay - t * dy); if (d > dm) { dm = d; m = i; } }
    if (m > 0 && dm > TOLL) { keep[m] = 1; st.push([a, m], [m, b]); }
  }
  const o = p.filter((_, i) => keep[i]); return o.length >= 4 ? o : p;
}
// Lettura del DBF e dello SHP (poligoni Z, tipo 15) senza librerie.
function dbf(f) {
  const b = fs.readFileSync(f), n = b.readUInt32LE(4), hl = b.readUInt16LE(8), rl = b.readUInt16LE(10), F = [];
  for (let o = 32; b[o] !== 0x0d; o += 32) F.push({ n: b.toString("latin1", o, o + 11).replace(/\0.*$/, ""), l: b[o + 16] });
  const R = [];
  for (let i = 0; i < n; i++) { let o = hl + i * rl + 1; const r = {}; for (const x of F) { r[x.n] = Buffer.from(b.subarray(o, o + x.l)).toString("utf8").trim(); o += x.l; } R.push(r); }
  return R;
}
function shp(f) {
  const b = fs.readFileSync(f), G = []; let o = 100;
  while (o < b.length) {
    const len = b.readInt32BE(o + 4) * 2, s = o + 8, t = b.readInt32LE(s);
    if (t === 5 || t === 15) {
      const np = b.readInt32LE(s + 36), nv = b.readInt32LE(s + 40), parts = [];
      for (let i = 0; i < np; i++) parts.push(b.readInt32LE(s + 44 + i * 4));
      const p0 = s + 44 + np * 4, pts = [];
      for (let i = 0; i < nv; i++) pts.push([b.readDoubleLE(p0 + i * 16), b.readDoubleLE(p0 + i * 16 + 8)]);
      G.push(parts.map((a, i) => pts.slice(a, i + 1 < np ? parts[i + 1] : nv)));
    } else G.push(null);
    o = s + len;
  }
  return G;
}

const base = path.join(SHP, "swissBOUNDARIES3D_1_5_TLM_HOHEITSGEBIET");
const R = dbf(base + ".dbf"), G = shp(base + ".shp");
if (R.length !== G.length) throw new Error("DBF e SHP non coincidono");
const C = new Map();
R.forEach((r, i) => {
  if (r.KANTONSNUM !== "21" || r.OBJEKTART !== "Gemeindegebiet" || !G[i]) return;
  const c = C.get(r.BFS_NUMMER) || { n: r.NAME, bfs: +r.BFS_NUMMER, r: [] };
  for (const ring of G[i]) c.r.push(semplifica(ring).map(([e, n]) => wgs(e, n)));
  C.set(r.BFS_NUMMER, c);
});
const comuni = [...C.values()].sort((a, b) => a.n.localeCompare(b.n, "it"));
if (comuni.length < 90 || comuni.length > 130) throw new Error("numero di Comuni inatteso: " + comuni.length);
fs.writeFileSync(path.join(__dirname, "..", "data", "comuni-ti.json"), JSON.stringify({
  formato: 1,
  fonte: "swissBOUNDARIES3D 1.5, stato 1° gennaio 2026, Ufficio federale di topografia swisstopo (data.geo.admin.ch)",
  url: "https://www.swisstopo.admin.ch/",
  nota: "Territori dei Comuni del Ticino (OBJEKTART Gemeindegebiet), semplificati a circa 40 m, coordinate [longitudine, latitudine]. Servono solo a ordinare le Cancellerie comunali per distanza.",
  comuni
}) + "\n");
console.log("Comuni:", comuni.length);

// Uffici turistici: indirizzo -> coordinate dal registro ufficiale degli indirizzi.
const righe = fs.readFileSync(CSV, "utf8").split("\n").slice(1).map(l => l.split(";")).filter(c => c.length > 16);
const MAPPA = { // indirizzo dell'elenco del Cantone -> via, numero e NPA come scritti nel registro
  "Via Bellinzona 5, 6710 Biasca": ["Via Bellinzona", "5", "6710 Biasca"],
  "Via Lavorceno 1, 6718 Olivone": ["Lavorceno", "1", "6718 Olivone"],
  "Piazza Collegiata 12, 6500 Bellinzona": ["Piazza Collegiata", "12", "6500 Bellinzona"],
  "Via della Stazione 22, 6780 Airolo": ["Via della Stazione", "22", "6780 Airolo"],
  "Via Magatti 6, 6900 Lugano": ["Via Massimiliano Magatti", "6", "6900 Lugano"],
  "Riva dal Garavéll 16, 6922 Morcote": ["Riva dal Garavèll", "16", "6922 Morcote"],
  "Piazza Lago, 6987 Caslano": ["Piazza Lago", "", "6987 Caslano"],
  "Via Brere 3, 6598 Tenero": ["Via Brere", "3", "6598 Tenero"],
  "Piazza Stazione FFS, 6600 Locarno": ["Piazza Stazione", "", "6600 Muralto"],
  "Viale Papio 5, 6612 Ascona": ["Viale Bartolomeo Papio", "5", "6612 Ascona"],
  "Via Vallemaggia 10, 6670 Avegno": ["Via Vallemaggia", "10", "6670 Avegno"],
  "Via Cantonale 29, 6574 Vira Gambarogno": ["Via Cantonale", "29", "6574 Vira (Gambarogno)"],
  "Via Leoncavallo 25, 6614 Brissago": ["Via R. Leoncavallo", "25", "6614 Brissago"],
};
const PP = path.join(__dirname, "..", "data", "patente-pesca.json"), P = JSON.parse(fs.readFileSync(PP, "utf8"));
for (const p of P.sportello.punti) {
  const k = Object.keys(MAPPA).find(a => p.indirizzo.endsWith(a)); if (!k) throw new Error("indirizzo senza corrispondenza: " + p.indirizzo);
  const [via, nr, npa] = MAPPA[k], V = righe.filter(c => c[4] === via && c[8] === npa);
  if (!V.length) throw new Error("via non trovata: " + via);
  let pr = "indirizzo", S = V.filter(c => c[5] === nr);
  if (!nr || !S.length) { pr = "via"; S = nr ? [V.reduce((a, c) => Math.abs(parseInt(c[5]) - +nr) < Math.abs(parseInt(a[5]) - +nr) ? c : a)] : V; }
  const e = S.reduce((s, c) => s + +c[15], 0) / S.length, n = S.reduce((s, c) => s + +c[16], 0) / S.length;
  p.pos = wgs(e, n); p.precisione = pr;
  console.log(p.luogo, pr, p.pos.join(", "));
}
P.fonti.posizioni = { titolo: "Registro ufficiale degli indirizzi degli edifici (swisstopo, 16.12.2026)", url: "https://www.swisstopo.admin.ch/" };
fs.writeFileSync(PP, JSON.stringify(P, null, 1));
