// Service worker: caches the app shell so the game installs and opens offline.
const CACHE = "snake-xenzia-v5";
const ASSETS = ["./", "index.html", "style.css?v=4", "game.js?v=4", "mp.js?v=4", "scores.js?v=4",
    "manifest.json", "icon.png", "icon-192.png", "apple-touch-icon.png"];

self.addEventListener("install", e => {
    e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
    e.waitUntil(caches.keys()
        .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
        .then(() => self.clients.claim()));
});
// Network first (so updates show up), fall back to cache when offline.
self.addEventListener("fetch", e => {
    const u = new URL(e.request.url);
    if (e.request.method !== "GET" || u.origin !== location.origin) return;
    e.respondWith(fetch(e.request).then(r => {
        const copy = r.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
        return r;
    }).catch(() => caches.match(e.request).then(r => r || caches.match("index.html"))));
});
