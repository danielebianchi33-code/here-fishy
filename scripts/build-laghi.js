#!/usr/bin/env node
// Temperatura dei laghi Verbano e Ceresio dal modello Simstrat di Alplakes (Eawag, alplakes-api.eawag.ch, CC BY 4.0,
// attribuzione "Data: Alplakes, Eawag (CC BY 4.0)"). L'API non accetta richieste dal sito dell'app, quindi i dati si
// preparano su GitHub. Per ogni lago (Maggiore, Lugano nord, Lugano sud): profilo di temperatura ogni 3 ore da ieri
// alla fine della simulazione (previsione di alcuni giorni) e profondità del termoclino; si scrivono le medie del
// giorno (ora svizzera) a poche profondità. Fair use: 1 richiesta di metadati + 2 per lago, pausa tra le richieste,
// User-Agent che identifica il progetto. Scelta di DaDo: Alplakes per la temperatura dei laghi.
const fs = require("fs"), path = require("path");
const API = process.env.ALPLAKES_API || "https://alplakes-api.eawag.ch";
const OUT = process.env.OUT || path.join(__dirname, "..", "data", "laghi-ti.json");
const DELAY = +(process.env.DELAY_MS || 2000);
const UA = "HereFishy-data-build (+https://github.com/danielebianchi33-code/here-fishy)";
const LAGHI = [
  { id: "maggiore", nome: "Lago Maggiore", bacino: "" },
  { id: "upperlugano", nome: "Lago di Lugano", bacino: "nord" },
  { id: "lowerlugano", nome: "Lago di Lugano", bacino: "sud" },
];
const PROF = [1, 5, 10, 20, 30, 50]; // metri sotto la superficie
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url) {
  const r = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}
const ymd = d => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Zurich" }).format(d); // AAAA-MM-GG in ora svizzera
const stamp = d => d.toISOString().slice(0, 10).replace(/-/g, "") + "0000";
const r2 = v => Math.round(v * 100) / 100;
const media = a => { const v = a.filter(x => typeof x === "number" && isFinite(x)); return v.length ? r2(v.reduce((s, x) => s + x, 0) / v.length) : null; };
// Dalla risposta depthtime (T, T_p10, T_p90: [profondità][tempo]) e point (Thermocline: [tempo]) alle medie del giorno.
function giorni(dt, tc) {
  const D = (dt.depth && dt.depth.data) || [], T = dt.time || [], V = dt.variables || {};
  const riga = p => { let k = -1, best = Infinity; D.forEach((d, i) => { if (Math.abs(d - p) < best) { best = Math.abs(d - p); k = i; } }); return best <= 0.5 ? k : -1; };
  const per = {};
  T.forEach((t, j) => { const g = ymd(new Date(t)); (per[g] || (per[g] = [])).push(j); });
  const tcT = (tc && tc.time) || [], tcV = (tc && tc.variables && tc.variables.Thermocline && tc.variables.Thermocline.data) || [];
  const out = {};
  for (const [g, js] of Object.entries(per).sort()) {
    const o = { n: js.length, T: {}, p10: {}, p90: {} };
    for (const p of PROF) {
      const k = riga(p); if (k < 0) continue;
      for (const [nome, v] of [["T", "T"], ["p10", "T_p10"], ["p90", "T_p90"]]) {
        const m = V[v] && V[v].data && V[v].data[k] ? media(js.map(j => V[v].data[k][j])) : null;
        if (m != null) o[nome][p] = m;
      }
    }
    const tcs = tcT.map((t, i) => ymd(new Date(t)) === g ? tcV[i] : null);
    o.termoclino = media(tcs);
    if (Object.keys(o.T).length) out[g] = o;
  }
  return out;
}
async function main() {
  const adesso = new Date(), da = new Date(adesso.getTime() - 864e5);
  const meta = await get(`${API}/simulations/1d/metadata`); await sleep(DELAY);
  const ss = (meta.find(m => m.model === "simstrat") || {}).lakes || [];
  const laghi = [];
  for (const L of LAGHI) {
    try {
      const m = ss.find(x => x.name === L.id); if (!m) { console.warn(L.id, "non nei metadati"); continue; }
      const fine = new Date(Date.parse(m.end_date + "T00:00:00Z") + 864e5); // fino a fine giornata dell'ultimo giorno
      const per = `${stamp(da)}/${stamp(fine)}`;
      const dt = await get(`${API}/simulations/1d/depthtime/simstrat/${L.id}/${per}?variables=T&variables=T_p10&variables=T_p90`); await sleep(DELAY);
      let tc = null; try { tc = await get(`${API}/simulations/1d/point/simstrat/${L.id}/${per}/1?variables=Thermocline`); } catch (e) { console.warn(L.id, "termoclino", e.message); }
      await sleep(DELAY);
      const g = giorni(dt, tc);
      if (Object.keys(g).length) laghi.push({ ...L, fine: m.end_date, giorni: g });
    } catch (e) { console.warn(L.id, e.message); if (/^429/.test(e.message)) break; }
  }
  const res = {
    fonte: "Alplakes, Eawag: modello Simstrat (simulazione e previsione)",
    attribuzione: "Data: Alplakes, Eawag (CC BY 4.0)",
    url: "https://www.alplakes.eawag.ch/",
    avviso: "Valori calcolati da un modello, non misurati: possono scostarsi dalla realtà. Il servizio è fornito \"così com'è\".",
    generato: adesso.toISOString(),
    profondita: PROF,
    nota: "Medie del giorno (ora svizzera) dei valori ogni 3 ore. p10 e p90: 10° e 90° percentile dell'insieme di previsioni meteorologiche ICON-CH2-EPS.",
    laghi,
  };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(res));
  console.log(`scritto ${OUT}: ${laghi.map(l => l.id + " fino al " + l.fine).join(", ")}, ${fs.statSync(OUT).size} byte`);
  if (!laghi.length) process.exit(1);
}
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = { giorni, PROF, LAGHI };
