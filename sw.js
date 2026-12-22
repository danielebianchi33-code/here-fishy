// Here Fishy! service worker: guscio dell'app in cache, funziona offline.
const CACHE = "herefishy-0.93.0";
const SHELL = ["./", "index.html", "come-funziona.html", "manifest.webmanifest", "icon-192.png", "icon-512.png"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (u.origin === location.origin) {
    // stale-while-revalidate per i file dell'app
    e.respondWith(caches.open(CACHE).then(async c => {
      const hit = await c.match(e.request);
      const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
  } else if (u.hostname === "api3.geo.admin.ch" && (u.pathname.endsWith("/identify") || u.pathname.includes("/MapServer/ch.swisstopo.swissboundaries3d-kanton-flaeche.fill/"))) {
    // confine, laghi e fiumi del Ticino: riquadro fisso, si scaricano una volta e restano disponibili offline
    e.respondWith(caches.open(CACHE).then(async c => (await c.match(e.request)) || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; })));
  } else if (u.hostname.endsWith("googleapis.com") || u.hostname.endsWith("gstatic.com") || u.hostname === "cdnjs.cloudflare.com") {
    e.respondWith(caches.open(CACHE).then(async c => (await c.match(e.request)) || fetch(e.request).then(r => { c.put(e.request, r.clone()); return r; })));
  }
});
