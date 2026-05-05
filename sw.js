// ── WindMonitor Service Worker ──────────────────────────────────────────────
// Caches the app shell so it loads instantly and works offline.
// Data fetches always go to the network (sensors need live data).

const CACHE_NAME   = 'windmonitor-v1';
const CACHE_URLS   = [
  './index.html',
  './manifest.json',
  'https://fonts.googleapis.com/css2?family=Share+Tech+Mono&family=Exo+2:wght@300;400;600;800&display=swap',
  'https://cdn.jsdelivr.net/npm/chart.js@4.4.3/dist/chart.umd.min.js',
  'https://cdn.jsdelivr.net/npm/chartjs-adapter-date-fns@3.0.0/dist/chartjs-adapter-date-fns.bundle.min.js',
];

// ── Install: cache app shell ─────────────────────────────────────────────────
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      // Use individual adds so one failure doesn't break everything
      return Promise.allSettled(CACHE_URLS.map(url => cache.add(url)));
    }).then(() => self.skipWaiting())
  );
});

// ── Activate: clean old caches ───────────────────────────────────────────────
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// ── Fetch: cache-first for app shell, network-first for API calls ────────────
self.addEventListener('fetch', event => {
  const url = event.request.url;

  // Always go to network for Google Apps Script / proxy calls (live sensor data)
  if (url.includes('script.google.com') ||
      url.includes('corsproxy.io') ||
      url.includes('allorigins.win')) {
    event.respondWith(fetch(event.request).catch(() =>
      new Response(JSON.stringify({ error: 'Offline — no cached sensor data' }),
        { headers: { 'Content-Type': 'application/json' } })
    ));
    return;
  }

  // Cache-first for everything else (app shell, fonts, Chart.js)
  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(response => {
        // Cache successful GET responses
        if (response && response.status === 200 && event.request.method === 'GET') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return response;
      }).catch(() => caches.match('./index.html'));
    })
  );
});
