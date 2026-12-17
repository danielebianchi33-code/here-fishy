// Server OSRM finto per il test di scripts/build-tragitti.js: distanza = linea d'aria × 1,3, tempo = 1 minuto per km.
const http = require("http");
const R = 6371000, rad = x => x * Math.PI / 180;
const d = (a, b) => { const dl = rad(b[1] - a[1]), dn = rad(b[0] - a[0]); const h = Math.sin(dl / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"), m = u.pathname.match(/^\/table\/v1\/driving\/(.+)$/);
  if (!m) { res.writeHead(404); return res.end(); }
  const c = m[1].split(";").map(s => s.split(",").map(Number));
  const S = u.searchParams.get("sources").split(";").map(Number), D = u.searchParams.get("destinations").split(";").map(Number);
  const distances = S.map(s => D.map(t => d(c[s], c[t]) * 1.3)), durations = distances.map(r => r.map(v => v / 1000 * 60));
  res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify({ code: "Ok", distances, durations }));
}).listen(+process.env.PORT || 4199, () => console.log("pronto"));
