#!/usr/bin/env node
// Dove sfocia ogni corso d'acqua (scelta di DaDo, 19.12.2026, «Dove sfocia»): in un lago o fuori dal Ticino = fiume,
// in un altro corso d'acqua = torrente. Dati: i tratti swissTLM3D di data/acque-ti.json, disegnati nel senso della corrente,
// e i territori dei Comuni ticinesi di data/comuni-ti.json (swissBOUNDARIES3D). Scrive data/foce-ti.json.
// Uso: node scripts/build-foce.js
const fs = require("fs"), path = require("path");
const D = path.join(__dirname, "..", "data");
// Tolleranze tecniche (in metri), modificabili in data/avviso-giornata.json (richiesta di DaDo: parametrizzabili).
const TOL = JSON.parse(fs.readFileSync(path.join(D, "avviso-giornata.json"), "utf8")).tolleranze_foce_m;

const R = 6371000, rad = x => x * Math.PI / 180, LAT0 = rad(46.3);
const xy = c => [rad(c[0]) * Math.cos(LAT0) * R, rad(c[1]) * R];
const dPt = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function dSeg(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
const dLinea = (p, L) => { let m = Infinity; for (let i = 1; i < L.length; i++) m = Math.min(m, dSeg(p, L[i - 1], L[i])); return m; };
function dentro(p, anello) {
  let s = false;
  for (let i = 0, j = anello.length - 1; i < anello.length; j = i++) {
    const [xi, yi] = anello[i], [xj, yj] = anello[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) s = !s;
  }
  return s;
}
// Distanza da un poligono (0 se dentro): anello esterno meno i buchi.
function dPoly(p, poly) {
  if (dentro(p, poly[0]) && !poly.slice(1).some(h => dentro(p, h))) return 0;
  return Math.min(...poly.map(r => dLinea(p, r)));
}

// La foce di un corso d'acqua: i tratti con lo stesso nome formano una rete orientata; i buchi brevi (ponti, tubi)
// si chiudono collegando la fine di un tratto all'inizio più vicino entro TOL.buco; se il corso attraversa un lago
// (per esempio una diga), la fine sul lago si collega all'inizio dello stesso corso che esce dallo stesso lago.
// La foce è la fine senza seguito che raccoglie più metri di corso a monte.
function foce(linee, laghi = []) {
  const L = linee.filter(l => l.length > 1).map(l => l.map(xy));
  const k = p => p[0].toFixed(1) + "," + p[1].toFixed(1);
  const ini = new Map();L.forEach((l, i) => { const x = k(l[0]); ini.set(x, (ini.get(x) || []).concat(i)); });
  const lung = l => l.reduce((s, p, i) => i ? s + dPt(p, l[i - 1]) : 0, 0);
  const dopo = L.map((l, i) => {
    const e = l[l.length - 1], n = ini.get(k(e));
    if (n) return n.filter(j => j !== i);
    let best = -1, bd = TOL.buco;
    L.forEach((m, j) => { if (j !== i) { const d = dPt(e, m[0]); if (d < bd) { bd = d; best = j; } } });
    if (best >= 0) return [best];
    const lg = laghi.find(x => dPoly(e, x.p) <= TOL.lago);
    if (!lg) return [];
    const usc = L.map((m, j) => ({ j, d: dPoly(m[0], lg.p) })).filter(x => x.j !== i && x.d <= TOL.lago);
    // solo inizi senza un tratto che arrivi lì: sono le uscite dal lago
    const arrivi = new Set(L.map(m => k(m[m.length - 1])));
    const u = usc.filter(x => !arrivi.has(k(L[x.j][0])) && dPt(e, L[x.j][0]) > TOL.buco);
    return u.length ? [u.sort((a, b) => dPt(e, L[a.j][0]) - dPt(e, L[b.j][0]))[0].j] : [];
  });
  const prima = L.map(() => []);dopo.forEach((n, i) => n.forEach(j => prima[j].push(i)));
  let meglio = null;
  L.forEach((l, i) => {
    if (dopo[i].length) return;
    const vis = new Set([i]), q = [i];let m = 0;
    while (q.length) { const j = q.shift();m += lung(L[j]);for (const p of prima[j]) if (!vis.has(p)) { vis.add(p);q.push(p); } }
    if (!meglio || m > meglio.m) meglio = { p: l[l.length - 1], m };
  });
  return meglio;
}

function calcola() {
  const A = JSON.parse(fs.readFileSync(path.join(D, "acque-ti.json"), "utf8"));
  const C = JSON.parse(fs.readFileSync(path.join(D, "comuni-ti.json"), "utf8"));
  const nome = a => String(a.n).split(" | ")[0].trim();
  const laghi = A.acque.filter(a => a.t === "lago" && Array.isArray(a.p)).flatMap(a => a.p.map(p => ({ n: nome(a), p: p.map(r => r.map(xy)) })));
  const corsi = {};for (const a of A.acque.filter(a => a.t === "corso" && Array.isArray(a.l))) (corsi[nome(a)] = corsi[nome(a)] || []).push(...a.l);
  const altri = Object.entries(corsi).flatMap(([n, ls]) => ls.filter(l => l.length > 1).map(l => ({ n, l: l.map(xy) })));
  const ti = C.comuni.flatMap(c => (c.r || []).map(r => r.map(xy))); // ogni anello è un pezzo di territorio
  if (!ti.length) throw new Error("Territori dei Comuni non trovati in comuni-ti.json");
  const out = {};
  for (const [n, ls] of Object.entries(corsi).sort()) {
    const f = foce(ls, laghi);if (!f) continue;
    const p = f.p;let r = null;
    const lg = laghi.find(x => dPoly(p, x.p) <= TOL.lago);
    if (lg) r = { foce: "lago", in: lg.n };
    else if (!ti.some(t => dentro(p, t))) r = { foce: "fuori" };
    else {
      const c = altri.filter(x => x.n !== n).map(x => ({ n: x.n, d: dLinea(p, x.l) })).sort((a, b) => a.d - b.d)[0];
      if (c && c.d <= TOL.corso) r = { foce: "corso", in: c.n };
    }
    out[n] = r || { foce: null };
  }
  const cnt = {};Object.values(out).forEach(x => cnt[x.foce] = (cnt[x.foce] || 0) + 1);
  return { cnt, out };
}
function main() {
  const { cnt, out } = calcola();
  fs.writeFileSync(path.join(D, "foce-ti.json"), JSON.stringify({
    formato: 1, generato: new Date().toISOString().slice(0, 10),
    regola: "Dove finisce ogni corso d'acqua: lago, fuori (esce dal Ticino), corso (si unisce a un altro corso d'acqua), null (non sicuro). Fiume o torrente si decide nell'app con tipo_da_foce di data/avviso-giornata.json.",
    fonti: "Tratti swissTLM3D di data/acque-ti.json (© swisstopo), disegnati nel senso della corrente; territori dei Comuni di data/comuni-ti.json (swissBOUNDARIES3D, © swisstopo).",
    tolleranze_m: TOL, conteggio: cnt, corsi: out,
  }, null, 0) + "\n");
  console.log("Scritto data/foce-ti.json:", JSON.stringify(cnt));
}
if (require.main === module) main();
module.exports = { foce, calcola, TOL };
