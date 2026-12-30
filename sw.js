/* Offline support: serve from cache, refresh in the background. */
const C = 'pt3d-2';
const F = ['./', 'periodic-table.html', 'css/app.css', 'icon.svg', 'manifest.webmanifest', 'vendor/three.bundle.min.js', 'vendor/fonts/archivo.woff2', 'vendor/fonts/newsreader.woff2', 'vendor/fonts/newsreader-italic.woff2', ...['elements', 'nuclides', 'spectra', 'molecules'].map(f => `js/data/${f}.js`), ...['core', 'engine', 'materials', 'specimens', 'lattice', 'quantum', 'stage', 'table', 'labs', 'game', 'learn', 'ui', 'panel', 'play', 'main'].map(f => `js/${f}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(F)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('pt3d-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(C).then(async c => { const hit = await c.match(e.request, { ignoreSearch: true }), net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }); if (hit) { e.waitUntil(net.catch(() => {})); return hit; } return net; }));
});
