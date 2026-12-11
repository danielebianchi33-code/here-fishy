// Test dello script che prepara data/acque-ti.json (geo.admin simulato con un server locale).
const { test, expect } = require("@playwright/test");
const http = require("http"), fs = require("fs"), os = require("os"), path = require("path");
const { execFile } = require("child_process");

const TI = { feature: { geometry: { type: "Polygon", coordinates: [[[8.37, 45.85], [9.10, 45.85], [9.10, 46.60], [8.37, 46.60], [8.37, 45.85]]] } } };
const f = (id, objektart, name, geometry) => ({ type: "Feature", featureId: id, geometry, properties: { objektart, name, gwl_nr: name ? "CH-" + name.length : null } });
const line = (a, b) => ({ type: "LineString", coordinates: [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b] });
const PAGE1 = [
  f(1, 4, "Ticino | Le Tessin | Tessin", line([9.0, 46.15], [9.01, 46.19])),
  f(2, 4, "Ticino | Le Tessin | Tessin", line([9.01, 46.19], [9.0, 46.25])),
  f(3, 4, "Calancasca", line([9.13, 46.28], [9.15, 46.32])),             // Grigioni: escluso
  f(4, 7, "Riale secco", line([8.8, 46.3], [8.81, 46.31])),               // canale asciutto: escluso
  f(5, 101, "Lago Tremorgio", { type: "Polygon", coordinates: [[[8.75, 46.46], [8.76, 46.46], [8.76, 46.47], [8.75, 46.47], [8.75, 46.46]]] }),
  ...Array.from({ length: 195 }, (_, i) => f(100 + i, 4, null, line([8.5, 46.5], [8.51, 46.51]))), // senza nome: esclusi
];
const PAGE2 = [f(1, 4, "Ticino | Le Tessin | Tessin", line([9.0, 46.15], [9.01, 46.19])), f(6, 4, "Verzasca", line([8.84, 46.2], [8.85, 46.26]))];

function server(mode) {
  const reqs = [];
  const s = http.createServer((req, res) => {
    reqs.push(req.url);
    if (mode === "403") { res.writeHead(403); return res.end(); }
    res.setHeader("Content-Type", "application/json");
    if (req.url.includes("swissboundaries3d-kanton-flaeche.fill/21")) return res.end(JSON.stringify(TI));
    const off = +new URL(req.url, "http://x").searchParams.get("offset");
    res.end(JSON.stringify({ results: off === 0 ? PAGE1 : off === 200 ? PAGE2 : [] }));
  });
  return new Promise(r => s.listen(0, () => r({ s, reqs, port: s.address().port })));
}
const run = (port, out) => new Promise(r => execFile("node", [path.join(__dirname, "..", "scripts", "build-acque.js")],
  { env: { ...process.env, API_BASE: `http://localhost:${port}`, OUT: out, DELAY_MS: "0", CELL: "1" } }, (err, stdout, stderr) => r({ err, stdout, stderr })));

test.describe("Script dati swissTLM3D", () => {
  test("tiene corsi d'acqua e laghi con nome in Ticino, con codici e fonti documentati", async () => {
    const { s, reqs, port } = await server();
    const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "hf-")), "acque.json");
    const r = await run(port, out);
    s.close();
    expect(r.err).toBeNull();
    const d = JSON.parse(fs.readFileSync(out, "utf8"));
    expect(d.acque.map(a => `${a.t}:${a.n}`)).toEqual(["lago:Lago Tremorgio", "corso:Ticino | Le Tessin | Tessin", "corso:Verzasca"]);
    expect(d.acque.find(a => a.n.startsWith("Ticino")).l.length).toBe(2);   // tratto ripetuto tra le pagine contato una volta
    expect(d.acque.find(a => a.t === "lago").p.length).toBe(1);
    expect(d.codici["4"].etichetta).toBe("Corso d'acqua");
    expect(d.codici["101"].etichetta).toBe("Lago");
    expect(d.codici["4"].fonte_definizione).toContain("swissTLM3D 2.4 Objektkatalog");
    expect(d.codici_trovati).toEqual({ 4: 199, 7: 1, 101: 1 });
    const offs = reqs.filter(u => u.includes("identify")).map(u => new URL(u, "http://x").searchParams.get("offset"));
    expect(offs).toEqual(["0", "200"]);
  });

  test("si ferma con 403 (regole di fair use)", async () => {
    const { s, port } = await server("403");
    const r = await run(port, path.join(os.tmpdir(), "hf-403.json"));
    s.close();
    expect(r.err).not.toBeNull();
    expect(r.stderr).toContain("403");
  });
});
