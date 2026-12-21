#!/usr/bin/env node
// Controllo annuale delle regole di pesca (richiesta di DaDo, 21.12.2026: ogni 15 dicembre).
// Riscarica i documenti ufficiali del Cantone, confronta lo SHA-256 con quello salvato e, se un documento è cambiato:
//  - estrae il testo con pdftotext come la prima volta;
//  - rigenera i file di dati con gli stessi script (in una copia temporanea: i file in uso in data/ non si toccano);
//  - legge la data di entrata in vigore dal testo («in vigore dal …», «entra in vigore il …»); se non c'è, la data resta
//    vuota (null) e l'app non usa i nuovi file finché DaDo non la conferma: la data non si inventa;
//  - salva testo, fonte e dati in data/regole/<cartella>/ e la registra in data/regole-in-vigore.json.
// L'app usa i file di una cartella solo dal giorno «dal» in poi (regUrl in index.html).
// Scrive il resoconto in regole-rapporto.md e, su GitHub Actions, cambiate=si|no in GITHUB_OUTPUT.
// Uso: node scripts/controlla-regole.js   (serve pdftotext, pacchetto poppler-utils)
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), crypto = require("crypto");
const { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
const D = p => path.join(ROOT, "data", p);
const MANI = D("regole-in-vigore.json");
const UA = "HereFishy-regole/1.0 (+https://github.com/danielebianchi33-code/here-fishy)";

// Documenti ufficiali: dove si scaricano, come si estrae il testo, quali script li convertono e in quali file.
const DOCS = [
  { id: "regolamento", nome: "Regolamento di applicazione della legge cantonale sulla pesca (RL 923.110)",
    url: "https://m3.ti.ch/CAN/RLeggi/public/index.php/raccolta-leggi/pdfatto/atto/11581",
    fonte: "regolamento-pesca-923.110.fonte.txt", testo: "regolamento-pesca-923.110.txt", opz: ["-layout"],
    build: ["build-periodi.js"], esce: ["periodi-pesca.json"], data: "note" },
  { id: "normative", nome: "Normative di pesca del Cantone Ticino (Ufficio della caccia e della pesca)",
    url: "https://www4.ti.ch/fileadmin/DT/temi/pesca/documentiApp/Normative_Pesca_TI.pdf",
    fonte: "normative-pesca-ti.fonte.txt", testo: "normative-pesca-ti.txt", opz: ["-layout"],
    build: ["build-specie.js", "build-regole-filtri.js"], esce: ["specie-pesca.json", "settori-regole.json"], citazioni: true },
  { id: "cartina", nome: "Cartina della pesca del Cantone Ticino",
    url: "https://www4.ti.ch/fileadmin/DT/temi/pesca/documenti/Cartina_pesca_TI.pdf",
    fonte: "cartina-pesca-ti.fonte.txt", testo: "cartina-pesca-ti.txt", opz: ["-layout"],
    build: ["build-settori.js"], esce: ["settori-pesca.json"] },
  { id: "decreto", nome: "Decreto esecutivo sulle zone di protezione (RL 923.250)",
    url: "https://m3.ti.ch/CAN/RLeggi/public/index.php/raccolta-leggi/pdfatto/atto/10543",
    fonte: "decreto-zone-protezione-2025-2030.fonte.txt", testo: "decreto-zone-protezione-2025-2030.txt", opz: ["-enc", "UTF-8"],
    build: ["build-decreto.js"], esce: ["decreto-zone-protezione.json"], data: "entra" },
  { id: "legge", nome: "Legge cantonale sulla pesca (RL 923.100)",
    url: "https://m3.ti.ch/CAN/RLeggi/public/index.php/raccolta-leggi/pdfatto/atto/11102",
    fonte: "patente-pesca.fonte.txt", testo: "legge-pesca-923.100.txt", opz: ["-layout"],
    build: [], esce: [], data: "note", amano: "data/patente-pesca.json (tipi, categorie e prezzi della patente) va aggiornato a mano" },
];
const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
const iso = (g, m, a) => `${a}-${String(m).padStart(2, "0")}-${String(g).padStart(2, "0")}`;

// Data di entrata in vigore letta dal testo, mai supposta.
//  note: raccolta delle leggi (m3.ti.ch), la modifica più recente nelle note «in vigore dal G.M.AAAA»;
//  entra: «entra in vigore il G mese AAAA».
function dataVigore(doc, txt) {
  if (doc.data === "note") {
    let max = null;
    for (const m of txt.matchAll(/in vigore dal (\d{1,2})\.(\d{1,2})\.(\d{4})/g)) { const d = iso(+m[1], +m[2], +m[3]); if (!max || d > max) max = d; }
    return max;
  }
  if (doc.data === "entra") {
    const m = txt.replace(/\s+/g, " ").match(/entra in vigore il (\d{1,2})°? ([a-z]+) (\d{4})/);
    if (m && MESI.includes(m[2])) return iso(+m[1], MESI.indexOf(m[2]) + 1, +m[3]);
  }
  return null;
}

function leggiManifesto() {
  try { return JSON.parse(fs.readFileSync(MANI, "utf8")); } catch { return null; }
}
// Ultima versione salvata di un file: la cartella più recente che lo contiene (anche se non ancora in vigore), altrimenti data/.
function ultimo(nome, mani) {
  const vs = ((mani && mani.versioni) || []).filter(v => fs.existsSync(path.join(ROOT, v.cartella, nome)));
  vs.sort((a, b) => (a.aggiunta || "").localeCompare(b.aggiunta || "") || (a.dal || "").localeCompare(b.dal || ""));
  return vs.length ? path.join(ROOT, vs[vs.length - 1].cartella, nome) : D(nome);
}
// SHA-256 salvato: il primo dopo l'indirizzo del documento nel file della fonte.
function shaSalvato(doc, mani) {
  const t = fs.readFileSync(ultimo(doc.fonte, mani), "utf8");
  const i = t.indexOf(doc.url); if (i < 0) return null;
  const m = t.slice(i).match(/[0-9a-f]{64}/); return m ? m[0] : null;
}

async function scarica(url) {
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), 120000);
  try {
    const r = await fetch(url, { headers: { "User-Agent": UA }, signal: ac.signal });
    if (!r.ok) throw new Error("risposta " + r.status);
    const b = Buffer.from(await r.arrayBuffer());
    if (b.slice(0, 5).toString() !== "%PDF-") throw new Error("il file scaricato non è un PDF");
    return b;
  } finally { clearTimeout(to); }
}

// Stessa normalizzazione dei test sulle citazioni parola per parola.
const N = s => s.replace(/[’‘]/g, "'").replace(/[-­]\s*\n\s*/g, "").replace(/\s+/g, " ");
function citazioniMancanti(dir) {
  const src = N(fs.readFileSync(path.join(dir, "data", "normative-pesca-ti.txt"), "utf8")).replace(/ \d (?=[A-Z])/g, " ");
  const out = [];
  const T = JSON.parse(fs.readFileSync(path.join(dir, "data", "tecniche-pesca.json"), "utf8"));
  for (const [k, c] of Object.entries(T.citazioni)) if (!src.includes(N(c.testo))) out.push(`tecniche-pesca.json, citazione «${k}» (${c.art})`);
  const R = JSON.parse(fs.readFileSync(path.join(dir, "data", "settori-regole.json"), "utf8"));
  for (const r of [...Object.values(R.principali).flat(), ...R.speciali_settori, ...R.speciali_acque, ...R.speciali_laghi])
    if (!src.includes(N(r.testo))) out.push(`settori-regole.json, regola «${r.titolo}» (${r.art})`);
  return out;
}

async function main() {
  const oggi = new Date().toISOString().slice(0, 10);
  const mani = leggiManifesto() || { formato: 1, versioni: [] };
  // Copia temporanea di data/ e scripts/ con le ultime versioni salvate: gli script scrivono lì, non nei file in uso.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "regole-"));
  fs.cpSync(D(""), path.join(tmp, "data"), { recursive: true });
  fs.cpSync(path.join(ROOT, "scripts"), path.join(tmp, "scripts"), { recursive: true });
  for (const v of mani.versioni) for (const f of fs.readdirSync(path.join(ROOT, v.cartella))) fs.copyFileSync(ultimo(f, mani), path.join(tmp, "data", f));

  const ris = [];
  for (const doc of DOCS) {
    const r = { doc };
    try {
      const pdf = await scarica(doc.url);
      r.sha = crypto.createHash("sha256").update(pdf).digest("hex");
      r.prima = shaSalvato(doc, mani);
      if (r.sha === r.prima) { r.stato = "invariato"; ris.push(r); continue; }
      const pp = path.join(tmp, doc.id + ".pdf"); fs.writeFileSync(pp, pdf);
      execFileSync("pdftotext", [...doc.opz, pp, path.join(tmp, "data", doc.testo)]);
      const txt = fs.readFileSync(path.join(tmp, "data", doc.testo), "utf8");
      r.dal = dataVigore(doc, txt);
      r.stato = "cambiato"; r.errori = [];
      for (const s of doc.build) {
        try { execFileSync(process.execPath, [path.join(tmp, "scripts", s)], { cwd: tmp, stdio: "pipe" }); }
        catch (e) { r.errori.push(`${s}: ${String(e.stderr || e.message).trim().split("\n").filter(Boolean).slice(-1)[0]}`); }
      }
    } catch (e) { r.stato = "errore"; r.msg = e.message; }
    ris.push(r);
  }

  const cambiati = ris.filter(r => r.stato === "cambiato");
  const mancanti = cambiati.some(r => r.doc.citazioni) ? citazioniMancanti(tmp) : [];
  // Salva testo, fonte e dati dei documenti cambiati, una cartella per data di entrata in vigore.
  for (const r of cambiati) {
    const cart = "data/regole/" + (r.dal || "senza-data-" + oggi) + "/";
    fs.mkdirSync(path.join(ROOT, cart), { recursive: true });
    fs.copyFileSync(path.join(tmp, "data", r.doc.testo), path.join(ROOT, cart, r.doc.testo));
    fs.writeFileSync(path.join(ROOT, cart, r.doc.fonte), `${r.doc.nome}\nFonte: ${r.doc.url}\nScaricato: ${oggi}\nSHA-256 del PDF: ${r.sha}\nTesto estratto con pdftotext ${r.doc.opz.join(" ")}.\nData di entrata in vigore letta dal testo: ${r.dal || "non trovata (da confermare)"}\n`);
    const ok = r.doc.esce.filter(() => !r.errori.length);
    for (const f of ok) fs.copyFileSync(path.join(tmp, "data", f), path.join(ROOT, cart, f));
    let v = mani.versioni.find(x => x.cartella === cart);
    if (!v) mani.versioni.push(v = { dal: r.dal || null, cartella: cart, aggiunta: oggi, documenti: [], file: [] });
    if (!v.documenti.includes(r.doc.id)) v.documenti.push(r.doc.id);
    for (const f of ok) if (!v.file.includes(f)) v.file.push(f);
  }
  if (cambiati.length) {
    mani.nota = "Regole nuove preparate da scripts/controlla-regole.js (richiesta di DaDo, 21.12.2026). L'app usa i file di una cartella solo dal giorno «dal» in poi; dal = null: data non trovata nel testo, i file non si usano finché DaDo non la conferma.";
    fs.writeFileSync(MANI, JSON.stringify(mani, null, 1) + "\n");
  }

  // Resoconto (corpo della proposta di modifica su GitHub).
  const L = [`# Controllo delle regole di pesca del ${oggi}`, ""];
  for (const r of ris) {
    L.push(`## ${r.doc.nome}`, `Fonte: ${r.doc.url}`);
    if (r.stato === "errore") L.push(`- **Errore:** ${r.msg}. Il documento non è stato controllato.`);
    else if (r.stato === "invariato") L.push(`- Invariato (SHA-256 ${r.sha}).`);
    else {
      L.push(`- **Cambiato.** SHA-256 nuovo ${r.sha}, prima ${r.prima || "non trovato"}.`);
      L.push(r.dal ? `- In vigore dal ${r.dal} (letto dal testo).` : "- **Data di entrata in vigore non trovata nel testo:** va confermata, fino ad allora l'app non usa questi file.");
      for (const e of r.errori) L.push(`- **Lo script non ha letto il nuovo testo:** ${e}. I dati vanno preparati a mano.`);
      if (!r.errori.length && r.doc.esce.length) L.push(`- File rigenerati: ${r.doc.esce.join(", ")}.`);
      if (r.doc.amano) L.push(`- ${r.doc.amano}.`);
    }
    L.push("");
  }
  if (mancanti.length) {
    L.push("## Citazioni non più presenti nelle nuove Normative", "Questi testi sono scritti nell'app parola per parola: vanno riletti e aggiornati a mano.", "");
    for (const m of mancanti) L.push(`- ${m}`);
    L.push("");
  }
  fs.writeFileSync(path.join(ROOT, "regole-rapporto.md"), L.join("\n"));
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `cambiate=${cambiati.length ? "si" : "no"}\n`);
  console.log(L.join("\n"));
  fs.rmSync(tmp, { recursive: true, force: true });
}
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = { dataVigore, DOCS };
