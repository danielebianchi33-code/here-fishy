#!/usr/bin/env node
// Qualità biologica dei corsi d'acqua (IBCH) della campagna MOCA 2016-2018, Tabella 1 del rapporto finale
// «Monitoraggio qualità biologica dei corsi d'acqua in Ticino – Macrozoobenthos» (ricevuta da DaDo il 22.12.2026;
// campagna finanziata dall'Ufficio della protezione delle acque e dell'approvvigionamento idrico).
// Legge data/ibch-moca-2016-2018.txt (pdftotext -layout del PDF, SHA-256 in data/ibch-moca.fonte.txt), converte le
// coordinate svizzere LV03 in WGS84 con le formule approssimate pubblicate da swisstopo (precisione di circa 1 m) e lega
// ogni stazione al corso d'acqua swissTLM3D più vicino di data/acque-ti.json, se entro la tolleranza di
// data/ibch-moca-criteri.json. Scrive data/ibch-moca.json. Uso: node scripts/build-ibch-moca.js
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const D = path.join(__dirname, "..", "data");
const TXT = path.join(D, "ibch-moca-2016-2018.txt"), ACQUE = path.join(D, "acque-ti.json");
const CRIT = path.join(D, "ibch-moca-criteri.json"), OUT = path.join(D, "ibch-moca.json");

// LV03 (y = est, x = nord) → WGS84, formule approssimate di swisstopo.
function wgs(y, x) {
  const yp = (y - 600000) / 1e6, xp = (x - 200000) / 1e6;
  const l = 2.6779094 + 4.728982 * yp + 0.791484 * yp * xp + 0.1306 * yp * xp * xp - 0.0436 * yp ** 3;
  const p = 16.9023892 + 3.238272 * xp - 0.270978 * yp * yp - 0.002528 * xp * xp - 0.0447 * yp * yp * xp - 0.0140 * xp ** 3;
  return [+(l * 100 / 36).toFixed(6), +(p * 100 / 36).toFixed(6)];
}

const RIGA = /^(MOCA[ _]\d+(?: provv\.)?)\s+(.+?)\s+(\d\d)\.(\d\d)\.(\d{4})\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\S.*\S)\s*$/;
function leggi(txt) {
  return txt.split("\n").filter(r => /^MOCA/.test(r)).map(r => {
    const m = r.match(RIGA); if (!m) throw new Error("riga non riconosciuta: " + r);
    const parti = m[2].split(/\s{2,}/);
    const [lon, lat] = wgs(+m[6], +m[7]);
    return { stazione: m[1], corpo_idrico: parti.length === 2 ? parti[0] : null, luogo: parti.length === 2 ? parti[1] : null, testo: m[2],
      data: `${m[5]}-${m[4]}-${m[3]}`, lv03: [+m[6], +m[7]], lon, lat, quota: +m[8], gi: +m[9], taxa: +m[10], vt: +m[11], ibch: +m[12], classe: m[13] };
  });
}

// Parole significative di un nome (minuscole, senza accenti, almeno 3 lettere, senza articoli e preposizioni).
const VUOTE = new Set(["del", "della", "dello", "dei", "delle", "di", "da", "la", "le", "il", "lo", "dal", "dalla"]);
const parole = t => String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z]+/).filter(w => w.length >= 3 && !VUOTE.has(w));
// Distanza in metri dal punto al tratto più vicino (piano locale, sufficiente per poche centinaia di metri).
function distanza(a, lon, lat) {
  const kx = 111320 * Math.cos(lat * Math.PI / 180), ky = 110540;
  let best = Infinity;
  for (const l of a.l) for (let k = 0; k < l.length; k++) {
    const p = l[k], q = l[Math.min(k + 1, l.length - 1)];
    const ax = (p[0] - lon) * kx, ay = (p[1] - lat) * ky, bx = (q[0] - lon) * kx, by = (q[1] - lat) * ky;
    const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, u = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0;
    best = Math.min(best, Math.hypot(ax + u * dx, ay + u * dy));
  }
  return best;
}
// Corso d'acqua swissTLM3D della stazione, tra quelli il cui primo nome (prima di «|») ha tutte le parole significative nel
// nome del corpo idrico della tabella (o nell'intera riga, se non si separa dal luogo): vale il nome più preciso (più parole
// in comune, così «Brenno Lucomagno» va al Brenno del Lucomagno e non al Brenno), poi il più vicino, entro la tolleranza.
function vicino(A, s, tol) {
  const W = new Set(parole(s.corpo_idrico || s.testo));
  let best = { d: Infinity, i: -1, w: 0 };
  A.forEach((a, i) => {
    if (a.t !== "corso" || !Array.isArray(a.l)) return;
    const n = parole(a.n.split("|")[0]);
    if (!n.length || !n.every(w => W.has(w))) return;
    const d = distanza(a, s.lon, s.lat);
    if (d > tol) { if (best.i < 0 && d < best.d) best = { d, i: -1, w: 0 }; return; }
    if (n.length > best.w || (n.length === best.w && d < best.d)) best = { d, i, w: n.length };
  });
  return best;
}

function build() {
  const raw = fs.readFileSync(TXT, "utf8"), C = JSON.parse(fs.readFileSync(CRIT, "utf8"));
  const acqueRaw = fs.readFileSync(ACQUE), A = JSON.parse(acqueRaw).acque;
  const st = leggi(raw).map(s => {
    const v = vicino(A, s, C.tolleranza_fiume_m), ok = v.i >= 0;
    return { ...s, acqua: ok ? A[v.i].n : null, gid: ok ? A[v.i].g : null, distanza_m: isFinite(v.d) ? Math.round(v.d) : null };
  });
  return {
    formato: 1,
    fonte: "Monitoraggio qualità biologica dei corsi d'acqua in Ticino – Macrozoobenthos, Rapporto finale 2016-2018, Tabella 1 (campagna MOCA 2016-2018)",
    citazione: "Campagna finanziata dall'Ufficio della protezione delle acque e dell'approvvigionamento idrico",
    url: "https://www4.ti.ch/dt/da/spaas/upaai/ufficio",
    testo_sha256: crypto.createHash("sha256").update(raw).digest("hex"),
    acque_sha256: crypto.createHash("sha256").update(acqueRaw).digest("hex"),
    nota: "Coordinate LV03 della tabella convertite in WGS84 con le formule approssimate di swisstopo. acqua e gid: corso d'acqua swissTLM3D (data/acque-ti.json) più vicino tra quelli con il nome del corpo idrico della tabella, entro tolleranza_fiume_m di data/ibch-moca-criteri.json, altrimenti null (distanza_m: distanza dal più vicino con quel nome). classe come scritta nella tabella.",
    stazioni: st
  };
}

if (require.main === module) {
  const J = build();
  fs.writeFileSync(OUT, JSON.stringify(J, null, 1) + "\n");
  for (const s of J.stazioni) console.log(`${s.stazione.padEnd(15)} ${String(s.testo).padEnd(40)} ${s.quota} m  ${s.classe.padEnd(12)} → ${s.acqua || "(nessuna)"} ${s.distanza_m} m`);
}
module.exports = { build, leggi, wgs };
