// Server statico minimale per i test (nessuna dipendenza).
const http = require("http"), fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const port = +process.env.PORT || 4173;
const types = { ".html": "text/html; charset=utf-8", ".js": "application/javascript", ".webmanifest": "application/manifest+json", ".png": "image/png", ".json": "application/json", ".css": "text/css" };
http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p.endsWith("/")) p += "index.html";
  const f = path.join(root, path.normalize(p));
  if (!f.startsWith(root) || f.includes("node_modules") || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": types[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
}).listen(port, () => console.log("http://localhost:" + port));
