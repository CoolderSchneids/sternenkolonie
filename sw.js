/* Offline-Betrieb: erst das Netz (für Updates), sonst die gespeicherte Kopie. */
const CACHE = 'sternenkolonie-v1';
const FILES = ['./', './index.html', './style.css', './logic.js', './ui.js', './manifest.webmanifest',
  './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('sternenkolonie-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const network = fetch(e.request, { cache: 'no-cache' }).then((res) => {
    if (res.ok) {
      const copy = res.clone();
      e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy)));
    }
    return res;
  });
  const cached = () => caches.match(e.request, { ignoreSearch: true });
  // Bei sehr schlechtem Empfang nach 3 Sekunden die Kopie nehmen.
  const slow = new Promise((resolve) => setTimeout(resolve, 3000)).then(cached);
  e.waitUntil(network.catch(() => {}));   // Kopie auch dann aktualisieren, wenn die Antwort schon raus ist
  e.respondWith(Promise.race([network, slow.then((r) => r || network)])
    .catch(() => cached().then((r) => r || Response.error())));
});
