// «Рубеж обороны» — service worker.
// Strategy: network-first for every same-origin GET (bypassing the HTTP cache), cache only as an
// offline fallback. A new deploy therefore can never be hidden behind a stale cache.
// version.json is never cached. Google Fonts: stale-while-revalidate.

const BUILD = '__BUILD__';
const CACHE = `rubezh-${BUILD}`;
const PREFIX = 'rubezh-';
const NET_TIMEOUT = 4000;

// App shell. The deploy workflow appends every shipped asset to ASSETS (see .github/workflows/pages.yml);
// the static list below is a best-effort fallback. Missing files are skipped, never fatal.
const ASSETS = [/*__ASSETS__*/];
const SHELL = [
  './', './index.html', './css/style.css', './manifest.webmanifest',
  './js/main.js', './js/config.js', './js/version.js', './js/audio.js', './js/pwa.js', './js/storage.js',
  './js/data/towers.js', './js/data/enemies.js', './js/data/maps.js', './js/data/endless.js',
  './js/engine/game.js', './js/render/renderer.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png', './icons/favicon.png',
];

const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(precache());
});

async function precache() {
  try {
    const cache = await caches.open(CACHE);
    const urls = [...new Set([...SHELL, ...ASSETS])];
    await Promise.all(urls.map(async (u) => {
      try {
        const res = await fetch(new Request(u, { cache: 'reload' }));
        if (res.ok) await cache.put(u, res);
      } catch { /* missing/unreachable — skip */ }
    }));
  } catch { /* never fail install */ }
}

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k)));
    } catch { /* ignore */ }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch { return; }

  if (url.origin === self.location.origin) {
    if (url.pathname.endsWith('/version.json')) return;   // browser default (page uses no-store) — never cached
    if (!req.url.startsWith(self.registration.scope)) return;
    event.respondWith(networkFirst(event, req, url));
    return;
  }
  if (FONT_HOSTS.includes(url.hostname)) {
    event.respondWith(staleWhileRevalidate(event, req));
  }
});

function cleanResponse(res) {
  // A redirected response cannot be used to answer a navigation — strip the redirect flag.
  if (!res.redirected) return res;
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: res.headers });
}

async function fromCache(req, url) {
  try {
    const cache = await caches.open(CACHE);
    let hit = await cache.match(req);
    if (!hit && url.search) hit = await cache.match(req, { ignoreSearch: true });
    if (!hit && req.mode === 'navigate') hit = (await cache.match('./index.html')) || (await cache.match('./'));
    if (!hit) hit = await caches.match(req, { ignoreSearch: true }); // any older rubezh cache
    return hit || null;
  } catch {
    return null;
  }
}

function networkFirst(event, req, url) {
  const isNav = req.mode === 'navigate';
  // Navigation requests cannot be re-initialised with options, so rebuild them from the URL.
  const netReq = isNav
    ? new Request(req.url, { cache: 'no-cache', credentials: 'same-origin', redirect: 'follow' })
    : new Request(req, { cache: 'no-cache' });

  const network = fetch(netReq).then(async (res) => {
    const out = isNav ? cleanResponse(res) : res;
    if (res.ok && (res.type === 'basic' || res.type === 'default')) {
      try {
        const cache = await caches.open(CACHE);
        await cache.put(req, out.clone());
      } catch { /* quota etc. */ }
    }
    return out;
  });
  event.waitUntil(network.catch(() => {}));

  return new Promise((resolve) => {
    let done = false;
    const finish = (r) => { if (!done && r) { done = true; resolve(r); } };

    network.then(finish, async () => {
      const cached = await fromCache(req, url);
      finish(cached || new Response('Нет соединения', {
        status: 503, statusText: 'Offline', headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      }));
    });

    // Slow network: serve from cache if we have it, keep refreshing the cache in the background.
    setTimeout(async () => {
      if (done) return;
      const cached = await fromCache(req, url);
      if (cached) finish(cached);
    }, NET_TIMEOUT);
  });
}

async function staleWhileRevalidate(event, req) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(req);
  const network = fetch(req).then(async (res) => {
    if (res && (res.ok || res.type === 'opaque')) {
      try { await cache.put(req, res.clone()); } catch { /* ignore */ }
    }
    return res;
  });
  event.waitUntil(network.catch(() => {}));
  if (cached) return cached;
  try { return await network; } catch { return Response.error(); }
}
