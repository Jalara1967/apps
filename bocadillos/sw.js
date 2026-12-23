// Lo crea herramientas/preparar.mjs. Guarda la app para que abra sin internet y la renueva por detrás.
const V = 'bocadillos-836b65961e', ARCHIVOS = ["./","app.css","app.js","codigos.js","comun.js","config.js","demo.js","fuentes.css","icono-192.png","icono-512.png","index.html","logica.js","manifest.webmanifest"];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('bocadillos-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(V).then(async c => {
    const guardado = await c.match(e.request, { ignoreSearch: true });
    const red = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (guardado) { e.waitUntil(red.catch(() => {})); return guardado; }
    return red.catch(() => c.match('./'));
  }));
});
