// ΛΜΧ4 στο κινητό: κρατά την εφαρμογή στο κινητό για να ανοίγει και χωρίς ίντερνετ.
// Κάθε νέα έκδοση από το laptop («Φτιάξε νέο αρχείο κινητού») έχει άλλο όνομα αποθήκης και αντικαθιστά την παλιά.
const CACHE = 'lmx4-kinito-__V__';
const FILES = __FILES__;
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== location.origin) return;
  if (u.pathname.endsWith('/stoixeia.bin')) return;   // τα στοιχεία πάντα από το δίκτυο (το κινητό κρατά αντίγραφο)
  e.respondWith(caches.open(CACHE).then(async c => (await c.match(req)) || (await c.match(req, { ignoreSearch: true })) || fetch(req)));
});
