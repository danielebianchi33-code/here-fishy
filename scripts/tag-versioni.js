#!/usr/bin/env node
// Tag e Release di GitHub per le versioni dell'app (richiesta di DaDo, 19.12.2026).
// Il commit di una versione è il primo in cui package.json porta quel numero.
// Passo 1 e passo 2 non avevano package.json: CLAUDE.md dice passo 1 = 0.1.0 e passo 2 = 0.2.0,
// e i loro commit si riconoscono dall'inizio del messaggio.
// Uso: node scripts/tag-versioni.js [--tutte] [--prova]
//   senza --tutte: solo la versione attuale di package.json; --prova: mostra cosa farebbe, senza creare niente.
const { execFileSync } = require("child_process");
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const PASSI = { "0.1.0": "Passo 1:", "0.2.0": "Passo 2:" };
const git = (...a) => execFileSync("git", a, { cwd: ROOT, encoding: "utf8", maxBuffer: 64 << 20 }).trim();

// Versioni in ordine, ognuna con il suo commit.
function versioni(g = git) {
  const out = [], visto = new Set();
  for (const [v, inizio] of Object.entries(PASSI)) {
    const c = g("log", "--reverse", "--format=%H %s").split("\n").find(r => r.slice(41).startsWith(inizio));
    if (c) { out.push({ v, c: c.slice(0, 40) }); visto.add(v); }
  }
  for (const c of g("log", "--reverse", "--format=%H", "--", "package.json").split("\n").filter(Boolean)) {
    let v;try { v = JSON.parse(g("show", `${c}:package.json`)).version } catch (e) { continue }
    if (v && !visto.has(v)) { visto.add(v); out.push({ v, c }); }
  }
  return out;
}
// Testo della versione nel CHANGELOG, da «## [x.y.z]» al titolo successivo.
function note(cl, v) {
  const r = cl.split("\n"), i = r.findIndex(x => x.startsWith(`## [${v}]`));
  if (i < 0) return "";
  const j = r.findIndex((x, k) => k > i && x.startsWith("## ["));
  return r.slice(i + 1, j < 0 ? r.length : j).join("\n").trim();
}
function main() {
  const tutte = process.argv.includes("--tutte"), prova = process.argv.includes("--prova");
  const att = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).version;
  const V = versioni(), cl = fs.readFileSync(path.join(ROOT, "CHANGELOG.md"), "utf8");
  const scelte = tutte ? V : V.filter(x => x.v === att);
  if (!scelte.length) { console.log(`Nessun commit trovato per la versione ${att}.`); return; }
  // Tag già presenti su GitHub (quelli solo locali non contano: si ricreano e si inviano).
  const tag = new Set(git("ls-remote", "--tags", "origin").split("\n").map(r => r.split("refs/tags/")[1]).filter(Boolean).map(t => t.replace(/\^\{\}$/, "")));
  // Tag e Release si creano insieme con l'API di GitHub (gh release create --target): con git push il token
  // dell'automazione non può inviare tag su commit vecchi con automazioni diverse da quelle di oggi.
  if (!prova && !process.env.GH_TOKEN) throw new Error("Manca GH_TOKEN: senza, si può solo provare con --prova.");
  const rel = new Set(prova ? [] : JSON.parse(execFileSync("gh", ["api", "--paginate", "--slurp", `repos/${process.env.GITHUB_REPOSITORY}/releases?per_page=100`], { cwd: ROOT, encoding: "utf8" })).flat().map(r => r.tag_name));
  let fatti = 0;const saltate = [];
  for (const { v, c } of scelte) {
    const t = "v" + v;
    if (tag.has(t) && (prova || rel.has(t))) continue;
    console.log(`${prova ? "[prova] " : ""}${tag.has(t) ? "Release" : "tag e Release"} ${t} su ${c.slice(0, 7)}`);
    if (prova) continue;
    try {
      execFileSync("gh", ["release", "create", t, ...(tag.has(t) ? ["--verify-tag"] : ["--target", c]), "--title", `Here Fishy! ${v}`, "--notes-file", "-", `--latest=${v === att}`],
        { cwd: ROOT, input: note(cl, v) || `Versione ${v}.`, stdio: ["pipe", "inherit", "inherit"] });
      fatti++;
    } catch (e) { saltate.push(t); } // si va avanti con le altre e alla fine si elencano quelle rifiutate
  }
  if (saltate.length) { console.log(`Rifiutate da GitHub (${saltate.length}): ${saltate.join(", ")}`); process.exitCode = 1; }
  console.log(`${prova ? "Prova finita" : "Fatto"}: ${scelte.length} versioni controllate, ${fatti} Release nuove.`);
}
if (require.main === module) main();
module.exports = { versioni, note, PASSI };
