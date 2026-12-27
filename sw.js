// Κρατάει στο κινητό τα αρχεία της εφαρμογής και τα εργαλεία PDF (cdnjs),
// ώστε να ανοίγει και χωρίς ίντερνετ. Πρώτα από τη μνήμη, και ανανεώνει στο παρασκήνιο.
// Λειτουργεί μόνο σε https (π.χ. GitHub Pages), όχι μέσα στο claude.ai.
const CACHE = 'lmx3-kinito-v3';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== location.origin && u.hostname !== 'cdnjs.cloudflare.com') return;
  if (u.pathname.endsWith('/stoixeia.bin')) return;   // τα στοιχεία πάντα από το δίκτυο· χωρίς δίκτυο ισχύουν όσα έχει ήδη η σελίδα
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(req, { ignoreSearch: u.origin === location.origin });
    const net = fetch(req).then(r => {
      if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone());
      return r;
    });
    if (hit) { e.waitUntil(net.catch(() => { })); return hit; }
    return net;
  }));
});
