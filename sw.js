// Abu Sajed service worker: shell precache + on-demand data cache.
const VERSION = 'abosajed-v2';
const CORE = [
  './', 'index.html', 'manifest.webmanifest',
  'assets/css/app.css',
  'assets/js/app.js', 'assets/js/store.js', 'assets/js/ui.js', 'assets/js/data.js',
  'assets/js/audio.js', 'assets/js/mushaf.js', 'assets/js/display.js', 'assets/js/lessons.js',
  'assets/js/views/home.js', 'assets/js/views/read.js', 'assets/js/views/memorise.js', 'assets/js/views/learn.js',
  'assets/fonts/amiri-quran-arabic-400-normal.woff2',
  'assets/fonts/cairo-arabic-400-normal.woff2',
  'assets/fonts/cairo-latin-400-normal.woff2',
  'assets/fonts/amiri-arabic-400-normal.woff2',
  'assets/fonts/amiri-arabic-700-normal.woff2',
  'assets/icons/icon-192.png', 'assets/icons/icon-512.png', 'assets/icons/favicon.svg',
  'data/quran.json',
];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await Promise.all(CORE.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // audio + nothing else: network as-is

  const isData = url.pathname.includes('/data/');
  if (isData) {
    e.respondWith((async () => {
      const c = await caches.open(VERSION);
      const hit = await c.match(req);
      if (hit) return hit;
      try {
        const r = await fetch(req);
        if (r.ok) c.put(req, r.clone());
        return r;
      } catch (err) {
        return new Response('{"error":"offline"}', { headers: { 'Content-Type': 'application/json' } });
      }
    })());
    return;
  }

  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    const hit = await c.match(req, { ignoreSearch: true });
    const net = fetch(req).then(r => {
      if (r.ok) c.put(req, r.clone());
      return r;
    }).catch(() => null);
    if (hit) { net.catch(() => {}); return hit; }   // stale-while-revalidate
    const r = await net;
    if (r) return r;
    const shell = await c.match('index.html');
    return shell || new Response('offline', { status: 503 });
  })());
});
