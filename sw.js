// N5 service worker: offline shell + fresh data.
const VERSION = 'n5-v18';
const SHELL = ['./', 'index.html', 'players.js', 'clubs.js', 'league.js', 'league-names.js', 'league-types.js', 'league-view.js', 'board-config.js', 'board.js', 'analytics.js', 'n5-icon.png', 'favicon.png', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === location.origin;
  // Access counting (Google Analytics) goes straight to the network, never from the cache.
  if (/(^|\.)(googletagmanager|google-analytics)\.com$/.test(url.hostname)) return;
  // Pages and data: network first so new players appear, fall back to cache offline.
  const fresh = sameOrigin && (req.mode === 'navigate' || /\/((players|clubs|league|league-types|league-view|board-config|board|analytics)\.js|league-history\.json)$/.test(url.pathname));
  if (fresh) {
    // cache:'no-cache' asks the server whether the file changed, so a new data file is not hidden by the browser's own 10-minute cache.
    e.respondWith(fetch(req, { cache: 'no-cache' }).then(r => { const c = r.clone(); caches.open(VERSION).then(x => x.put(req, c)); return r; })
      .catch(() => caches.match(req).then(r => r || caches.match('index.html'))));
    return;
  }
  // Everything else (images, fonts): cache first, update in background.
  e.respondWith(caches.match(req).then(hit => {
    const net = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) { const c = r.clone(); caches.open(VERSION).then(x => x.put(req, c)); } return r; }).catch(() => hit);
    return hit || net;
  }));
});
