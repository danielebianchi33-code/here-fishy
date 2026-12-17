#!/usr/bin/env node
// 0.63.0 (richiesta di DaDo, scelte del 17.12.2026 «Tabella pronta da OpenStreetMap» e «Municipio da OpenStreetMap»):
// tragitti in auto dai Comuni del Ticino agli sportelli della patente, calcolati una volta sola qui e non sul telefono.
// - Arrivo alle Cancellerie: il municipio del Comune su OpenStreetMap (amenity=townhall). Che la Cancelleria stia nel
//   municipio è un'ipotesi, e il file lo dice. Un municipio vale solo se è l'unico nel territorio del Comune
//   (data/comuni-ti.json) o l'unico il cui nome contiene il nome del Comune; altrimenti il Comune non ha punto d'arrivo.
//   Lo stesso edificio presente più volte (stesso elemento, o a meno di 100 m) conta una volta. Un municipio unico che
//   porta il nome di un altro Comune, anche aggregato (data/elenco-comuni-ti.txt, Registro di commercio), si scarta.
// - Arrivo agli uffici turistici: la posizione già in data/patente-pesca.json (registro ufficiale degli indirizzi).
// - 0.64.0: dove il municipio manca, l'indirizzo della Cancelleria dal sito del Comune (data/cancellerie-ti.json).
// - Partenza: per ogni Comune il suo municipio (o l'indirizzo della Cancelleria); se manca, il baricentro del territorio. Il telefono usa la riga del
//   Comune in cui sta il punto di partenza: la posizione non lascia mai il telefono.
// - Percorsi: OSRM (profilo auto) sui dati OpenStreetMap della Svizzera, © OpenStreetMap contributors, licenza ODbL.
// Uso (dall'automazione .github/workflows/dati-tragitti.yml):
//   node scripts/build-tragitti.js <municipi.geojson> <url OSRM> [data OSM]
// Scrive data/tragitti-ti.json.
const fs = require("fs"), path = require("path");
const [, , GJ, OSRM, DATA_OSM] = process.argv;
if (!GJ || !OSRM) { console.error("uso: node scripts/build-tragitti.js <municipi.geojson> <url OSRM> [data OSM]"); process.exit(1); }
const ROOT = path.join(__dirname, "..");
const OUT = process.env.OUT || path.join(ROOT, "data", "tragitti-ti.json");
const C = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "comuni-ti.json"), "utf8")).comuni;
const P = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "patente-pesca.json"), "utf8")).sportello.punti;
// CANCELLERIE: altro file degli indirizzi; "-" = nessuno (per i test).
const FC = process.env.CANCELLERIE || path.join(ROOT, "data", "cancellerie-ti.json"), CANC = FC !== "-" && fs.existsSync(FC) ? JSON.parse(fs.readFileSync(FC, "utf8")).comuni : {};
// Nomi dei Comuni di oggi e di prima delle aggregazioni (celle "Nome" o "Nome (COMUNE ATTUALE)").
const NOMI = new Set(C.map(c => c.n));
for (const l of fs.readFileSync(path.join(ROOT, "data", "elenco-comuni-ti.txt"), "utf8").split("\n"))
  for (const cell of l.trim().split(/\s{2,}/)) { const m = cell.match(/^(.+?) \(([^)]+)\)$/); if (m) NOMI.add(m[1]); }

const norm = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const inRing = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const inCom = (x, y, c) => c.r.some(r => inRing(x, y, r));
const round = (v, d) => Math.round(v * 10 ** d) / 10 ** d;
// Punto rappresentativo di un elemento OSM: il punto, o la media dei vertici dell'anello esterno.
function punto(g) {
  if (!g) return null;
  if (g.type === "Point") return g.coordinates;
  const ring = g.type === "Polygon" ? g.coordinates[0] : g.type === "MultiPolygon" ? g.coordinates[0][0] : g.type === "LineString" ? g.coordinates : null;
  if (!ring || !ring.length) return null;
  const pts = ring.length > 1 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1] ? ring.slice(0, -1) : ring;
  return [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
}
function baricentro(c) {
  let best = null, ba = 0;
  for (const r of c.r) { let A = 0, X = 0, Y = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const f = r[j][0] * r[i][1] - r[i][0] * r[j][1]; A += f; X += (r[j][0] + r[i][0]) * f; Y += (r[j][1] + r[i][1]) * f; }
    if (Math.abs(A) > ba) { ba = Math.abs(A); best = [X / (3 * A), Y / (3 * A)]; } }
  return best;
}
const parole = s => " " + norm(s) + " ";
const nomina = (testo, nome) => parole(testo).includes(parole(nome));
const altroComune = (t, c) => [...NOMI].some(n => norm(n) !== norm(c.n) && !nomina(c.n, n) && nomina(t.nome, n));
const metri = (a, b) => Math.hypot((a[0] - b[0]) * 111320 * Math.cos(a[1] * Math.PI / 180), (a[1] - b[1]) * 110570);
const unici = L => L.filter((t, i) => !L.slice(0, i).some(u => (t.id && u.id === t.id) || metri(u.pos, t.pos) < 100));
// Tipi di municipio che non sono la sede del Comune (OSM wiki, townhall:type).
const NON_SEDE = new Set(["community_centre", "youth", "senior"]);

async function main() {
  const feats = JSON.parse(fs.readFileSync(GJ, "utf8")).features || [];
  const th = feats.filter(f => f.properties && f.properties.amenity === "townhall" && !NON_SEDE.has(f.properties["townhall:type"]))
    .map(f => ({ pos: punto(f.geometry), nome: f.properties.name || "", id: f.properties["@id"] || f.id || "", tipo: f.properties["townhall:type"] || "" })).filter(t => t.pos);
  const municipi = {}, scelta = {}, dubbi = {};
  for (const c of C) {
    const dentro = unici(th.filter(t => inCom(t.pos[0], t.pos[1], c)));
    let m = null, come = "nessun municipio su OpenStreetMap";
    if (dentro.length === 1 && altroComune(dentro[0], c)) { come = "unico municipio, ma con il nome di un altro Comune"; dubbi[c.bfs] = dentro.map(t => ({ nome: t.nome, tipo: t.tipo, osm: String(t.id) })); }
    else if (dentro.length === 1) { m = dentro[0]; come = "unico municipio nel territorio"; }
    else if (dentro.length > 1) {
      const n = unici(dentro.filter(t => nomina(t.nome, c.n)));
      if (n.length === 1) { m = n[0]; come = "unico municipio con il nome del Comune"; } else { come = dentro.length + " municipi nel territorio, nessuno sicuro"; dubbi[c.bfs] = dentro.map(t => ({ nome: t.nome, tipo: t.tipo, osm: String(t.id), pos: [round(t.pos[0], 5), round(t.pos[1], 5)] })); }
    }
    scelta[c.bfs] = come;
    if (m) municipi[c.bfs] = { pos: [round(m.pos[0], 5), round(m.pos[1], 5)], nome: m.nome, osm: String(m.id) };
    // 0.64.0 (scelta di DaDo «Siti ufficiali dei Comuni»): senza municipio sicuro, l'indirizzo della Cancelleria dal sito
    // del Comune (data/cancellerie-ti.json), con la posizione dal registro ufficiale degli indirizzi.
    else if (CANC[c.bfs]) { municipi[c.bfs] = { pos: CANC[c.bfs].pos, nome: CANC[c.bfs].indirizzo, sito: CANC[c.bfs].sito }; scelta[c.bfs] = "indirizzo dal sito del Comune (" + come + ")"; }
  }
  const orig = C.map(c => ({ bfs: c.bfs, da: municipi[c.bfs] ? "municipio" : "baricentro", pos: municipi[c.bfs] ? municipi[c.bfs].pos : baricentro(c).map(v => round(v, 5)) }));
  const dest = [...C.filter(c => municipi[c.bfs]).map(c => ({ t: "c", bfs: c.bfs, pos: municipi[c.bfs].pos })),
    ...P.map((p, i) => ({ t: "u", i, pos: p.pos })).filter(d => d.pos)];
  const coords = [...orig, ...dest].map(x => x.pos[0] + "," + x.pos[1]).join(";");
  const S = orig.map((_, i) => i).join(";"), D = dest.map((_, i) => orig.length + i).join(";");
  const url = `${OSRM.replace(/\/$/, "")}/table/v1/driving/${coords}?sources=${S}&destinations=${D}&annotations=distance,duration`;
  const r = await fetch(url);
  if (!r.ok) throw new Error("OSRM " + r.status);
  const j = await r.json();
  if (j.code !== "Ok" || !Array.isArray(j.distances)) throw new Error("OSRM: " + j.code);
  const km = {}, min = {};
  orig.forEach((o, a) => {
    km[o.bfs] = j.distances[a].map(v => v == null ? null : round(v / 1000, 1));
    min[o.bfs] = j.durations[a].map(v => v == null ? null : Math.round(v / 60));
  });
  const out = {
    formato: 1,
    fonte: "Dati © OpenStreetMap contributors (licenza ODbL), percorsi calcolati con OSRM, profilo auto",
    url: "https://www.openstreetmap.org/copyright",
    dati_osm: DATA_OSM || null,
    generato: new Date().toISOString(),
    nota: "Tragitti in auto dal municipio di ogni Comune (o dal baricentro del territorio, se il municipio manca) agli sportelli. Per le Cancellerie si usa il municipio di OpenStreetMap (che la Cancelleria stia nel municipio è un'ipotesi) o, dove manca, l'indirizzo dal sito ufficiale del Comune (campo «sito»). Tempi senza traffico.",
    origini: orig, municipi, scelta, dubbi,
    dest: dest.map(d => d.t === "c" ? { t: "c", bfs: d.bfs } : { t: "u", i: d.i }),
    km, min,
  };
  fs.writeFileSync(OUT, JSON.stringify(out));
  const n = Object.keys(municipi).length;
  console.log(`Comuni: ${C.length}, con municipio: ${n}, senza: ${C.length - n}; destinazioni: ${dest.length}`);
}
main().catch(e => { console.error(e); process.exit(1); });
