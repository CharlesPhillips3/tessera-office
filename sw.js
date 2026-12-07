/* Tessera Office offline cache: serve the app shell from cache, refresh it in the background. */
const V = 'tessera-' + (new URL(location.href).searchParams.get('v') || 'dev');
const SHELL = ['./', 'index.html', 'css/app.css', 'icon.svg', 'manifest.webmanifest', 'version.json',
  ...['core', 'docx', 'docs', 'sheets', 'slides', 'mail', 'notes', 'web', 'gif', 'image', 'music', 'video', 'meet', 'collab', 'extras', 'local', 'templates'].map(f => `js/${f}.js`)];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/')) return;
  if (u.pathname.endsWith('/version.json')) { e.respondWith(fetch(e.request).catch(() => caches.match(e.request, { ignoreSearch: true }))); return; }
  e.respondWith(caches.open(V).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
