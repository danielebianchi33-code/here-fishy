#!/usr/bin/env node
// 0.64.0 (scelta di DaDo «Siti ufficiali dei Comuni», 17.12.2026): indirizzo della Cancelleria per i Comuni dove
// OpenStreetMap non dà un municipio sicuro (vedi data/tragitti-ti.json, campo "scelta").
// - Indirizzo: letto sul sito ufficiale del Comune il 17.12.2026 (campo "sito"); non esiste un elenco ufficiale cantonale
//   con gli indirizzi delle Cancellerie. local.ch non si usa: le condizioni d'uso di localsearch vietano robot ed estrazione
//   di elenchi di indirizzi (punti 4 e 5, letti il 17.12.2026).
// - Posizione: l'indirizzo nel registro ufficiale degli indirizzi degli edifici (swisstopo), cercato solo nel territorio
//   del Comune (numero UST). Deve esserci una sola corrispondenza esatta, altrimenti lo script si ferma.
// - Dove il sito non dà via e numero il Comune resta senza indirizzo ("senza"), con il motivo.
// Uso, a mano: node scripts/build-cancellerie.js <csv del registro (amtliches-gebaeudeadressverzeichnis_ch_2056.csv)> [sha256 dello zip]
// Scrive data/cancellerie-ti.json. Il telefono non contatta i siti dei Comuni.
const fs = require("fs"), path = require("path");
const [, , CSV, SHA] = process.argv;
if (!CSV) { console.error("uso: node scripts/build-cancellerie.js <csv registro indirizzi> [sha256 zip]"); process.exit(1); }
function wgs(e, n) { // LV95 -> WGS84, formule approssimate di swisstopo (errore < 1 m), come in build-sportelli.js
  const y = (e - 2600000) / 1e6, x = (n - 1200000) / 1e6;
  const lo = 2.6779094 + 4.728982 * y + 0.791484 * y * x + 0.1306 * y * x * x - 0.0436 * y * y * y;
  const la = 16.9023892 + 3.238272 * x - 0.270978 * y * y - 0.002528 * x * x - 0.0447 * y * y * x - 0.014 * x * x * x;
  return [Math.round(lo * 100 / 36 * 1e5) / 1e5, Math.round(la * 100 / 36 * 1e5) / 1e5];
}
// [numero UST, indirizzo come scritto dal sito, via nel registro, numero, NPA, sito letto, nota]
const L = [
  [5281, "Via Lucomagno 14, CH-6710 Biasca", "Via Lucomagno", "14", "6710", "https://www.biasca.ch/"],
  [5324, "Via Vallemaggia 74, 6672 Gordevio", "Via Vallemaggia", "74", "6672", "https://www.avegnogordevio.ch/"],
  [5161, "Via Cantonale 63, 6936 Cademario", "Via Cantonale", "63", "6936", "https://www.cademario.ch/"],
  [5162, "Via Strécia 3, CH-6814 Cadempino", "Via Strécia", "3", "6814", "https://www.cadempino.ch/"],
  [5307, "Stradómm 90, 6684 Campo Vallemaggia", "Stradómm", "90", "6684", "https://www.campo-vallemaggia.ch/"],
  [5310, "Via Pretorio 4, 6675 Cevio", "Via Pretorio", "4", "6675", "https://www.cevio.ch/"],
  [5138, "Via Locarno 7, CH-6516 Cugnasco", "Via Locarno", "7", "6516", "https://www.cugnasco-gerra.ch/"],
  [5269, "Piazza dal Cumün 1, 6835 Morbio Superiore", "Piazza dal Cumün", "1", "6835", "https://www.comunebreggia.ch/"],
  [5096, "Via Orselina 1, 6645 Brione s/Minusio", "Via Orselina", "1", "6645", "https://www.brione.ch/"],
  [5071, "Via Cantonale 25, CH-6774 Dalpe", "Via Cantonale", "25", "6774", "https://www.dalpe.ch/"],
  [5072, "Piazza Stefano Franscini 1, CH-6760 Faido", "Piazza Stefano Franscini", "1", "6760", "https://www.faido.ch/Richiesta-di-informazioni-28875800"],
  [5073, "Piazza del Municipio 1, 6743 Bodio", "Piazza del Municipio", "1", "6743", "https://www.giornico.ch/"],
  [5108, "Via San Gottardo 44, 6596 Gordola", "Via San Gottardo", "44", "6596", "https://www.gordola.ch/"],
  [5186, "Via del Miglio 9, CH-6916 Grancia", "Via del Miglio", "9", "6916", "https://www.grancia.ch/"],
  [5187, "Via Cantonale 30, CH-6929 Gravesano", "Via Cantonale", "30", "6929", "https://www.gravesano.ch/"],
  [5189, "Via al Casello 3, CH-6814 Lamone", "Via al Casello", "3", "6814", "https://www.lamone.ch/"],
  [5395, "Via Alice Meyer 8, CH-6986 Novaggio", "Via Alice Meyer", "8", "6986", "https://www.lema.ch/"],
  [5010, "Via Giuseppe Pronzini 1, CH-6533 Lumino", "Via Giuseppe Pronzini", "1", "6533", "https://www.lumino.ch/"],
  [5193, "Via Cantonale 25, 6983 Magliaso", "Via Cantonale", "25", "6983", "https://www.magliaso.ch/"],
  [5117, "Via alla Chiesa 7, CH-6647 Mergoscia", "Alla Chiesa", "7", "6647", "http://www.comune-mergoscia.ch/"],
  [5238, "Via Cantonale 65, 6804 Bironico", "Via Cantonale", "65", "6804", "https://www.monteceneri.ch/"],
  [5120, "Via Municipio 3, 6600 Muralto", "Via Municipio", "3", "6600", "https://www.muralto.ch/"],
  [5205, "Piazza delle Scuole 3, CH-6933 Muzzano", "Piazza delle Scuole", "3", "6933", "https://www.muzzano.ch/"],
  [5121, "Via al Parco 18, 6644 Orselina", "Via al Parco", "18", "6644", "https://www.orselina.ch/"],
  [5077, "Piazza Croce Bianca 36, CH-6742 Pollegio", "Piazza Croce Bianca", "36", "6742", "https://www.pollegio.ch/"],
  [5214, "Via Cantonale 22, CH-6948 Porza", "Via Cantonale", "22", "6948", "https://www.porza.ch/"],
  [5216, "Contrada Vecchia Cantonale 42, 6984 Pura", "Contrada vecchia cantonale", "42", "6984", "https://www.pura.ch/"],
  [5221, "Via Cantonale 10, 6942 Savosa", "Via Cantonale", "10", "6942", "https://www.savosa.ch/"],
  [5050, "Via Orino 11, 6713 Malvaglia", "Via Orino", "11", "6713", "https://www.serravalle.ch/"],
  [5240, "Via Cantonale 89, CH-6818 Melano", "Via Cantonale", "89", "6818", "https://www.valmara.ch/"],
  [5230, "Piazzetta Municipio 6, 6992 Vernate", "Piazzetta Municipio", "6", "6992", "https://www.vernate.ch/servizi/cancelleria-comunale/"],
  [5399, "Via S. Antonio 5, CH-6632 Vogorno", "Via Sant'Antonio", "5", "6632", "https://www.verzasca.swiss/"],
  [5231, "via A. Daldini 13, CH-6943 Vezia", "Via A. Daldini", "13", "6943", "https://www.vezia.ch/"],
  [5236, "Piazza Brocchi 2, 6926 Montagnola", "Piazza Brocchi", "2", "6926", "https://www.collinadoro.swiss/Home",
    "Il sito dà due sedi dell'amministrazione: Montagnola (Piazza Brocchi 2, scelta qui perché elencata per prima e con più ore di sportello) e Gentilino (Via Chioso 1)."],
  [5239, "Via Lugano 23, 6988 Ponte Tresa", "Via Lugano", "23", "6988", "https://www.tresa.ch/",
    "Il sito dà due sportelli: Ponte Tresa (Via Lugano 23, indirizzo del Comune nei contatti, scelto qui) e Sessa (Via Santa Maria 18, solo il martedì)."],
];
const SENZA = {
  5063: ["https://www.bedretto.ch/", "Il sito dà solo «Villa, CH-6781 Bedretto», senza via e numero."],
  5304: ["https://www.bosco-gurin.ch/", "Il sito non dà l'indirizzo della Cancelleria."],
  5309: ["https://www.cerentino.ch/", "Il sito dà solo «CH - 6683 Cerentino TI», senza via e numero."],
  5112: ["https://www.lavertezzo.ch/contatti-mail-e-no-telefonici/2-cancelleria", "Il sito dà solo «Riazzino, CH-6595», senza via e numero."],
  5323: ["https://www.lavizzara.ch/", "Il sito dà solo «6694 Prato Sornico», senza via e numero."],
  5315: ["https://www.linescio.ch/", "Il sito dà solo «CH - 6682 Linescio TI», senza via e numero."],
};
const norm = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const R = fs.readFileSync(CSV, "utf8").split("\n").map(l => l.split(";")).filter(c => c.length > 16 && c[11] === "TI");
const comuni = {};
for (const [bfs, ind, via, nr, npa, sito, nota] of L) {
  const S = R.filter(c => +c[9] === bfs && c[8].startsWith(npa + " ") && norm(c[4]) === norm(via) && c[5] === nr);
  if (S.length !== 1) throw new Error(`${bfs} ${ind}: ${S.length} corrispondenze nel registro`);
  comuni[bfs] = { indirizzo: ind, sito, egaid: S[0][0], pos: wgs(+S[0][15], +S[0][16]), ...(nota ? { nota } : {}) };
}
const senza = {}; for (const [b, [sito, motivo]] of Object.entries(SENZA)) senza[b] = { sito, motivo };
const out = {
  formato: 1,
  nota: "Indirizzi delle Cancellerie letti sui siti ufficiali dei Comuni il 17.12.2026, solo per i Comuni senza un municipio sicuro su OpenStreetMap. Posizione dal registro ufficiale degli indirizzi degli edifici.",
  letto: "2026-12-17",
  posizioni: { titolo: "Registro ufficiale degli indirizzi degli edifici (swisstopo, data.geo.admin.ch, file del 17.12.2026)", url: "https://www.swisstopo.admin.ch/", sha256_zip: SHA || null },
  comuni, senza,
};
fs.writeFileSync(path.join(__dirname, "..", "data", "cancellerie-ti.json"), JSON.stringify(out, null, 1) + "\n");
console.log(`Cancellerie con indirizzo: ${Object.keys(comuni).length}, senza: ${Object.keys(senza).length}`);
