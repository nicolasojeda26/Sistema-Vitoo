// Service worker de Vito Store: deja la caja (/vender) funcionando sin internet.
// - Archivos de la app (/_next/static): se guardan la primera vez y se sirven desde la computadora.
// - Páginas: siempre se piden a internet; sin conexión, /vender sale de la copia guardada
//   y el resto muestra un aviso para volver a la caja.
// Las ventas, la búsqueda y el catálogo sin conexión los maneja la página (IndexedDB), no este archivo.
const VERSION = 'vito-v1'
const PAGINA_CAJA = '/vender'
const SIN_CONEXION = '/sin-conexion.html'

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll([SIN_CONEXION, '/icono-192.png'])))
  self.skipWaiting()
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

// La página avisa qué archivos cargó antes de que este service worker estuviera activo.
self.addEventListener('message', (e) => {
  if (e.data?.tipo !== 'guardar' || !Array.isArray(e.data.urls)) return
  e.waitUntil(
    caches.open(VERSION).then((c) =>
      Promise.all(
        e.data.urls
          .filter((u) => typeof u === 'string' && new URL(u, self.location.origin).origin === self.location.origin)
          .map((u) => c.match(u).then((ya) => ya || fetch(u, { credentials: 'same-origin' }).then((r) => (r.ok ? c.put(u, r) : null)).catch(() => null))),
      ),
    ),
  )
})

const esEstatico = (url) => url.pathname.startsWith('/_next/static/') || /\.(?:png|svg|ico|woff2?|webmanifest)$/.test(url.pathname) || url.pathname === '/logo'

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return

  if (esEstatico(url)) {
    e.respondWith(
      caches.open(VERSION).then((c) =>
        c.match(req).then(
          (ya) =>
            ya ||
            fetch(req).then((r) => {
              if (r.ok) c.put(req, r.clone())
              return r
            }),
        ),
      ),
    )
    return
  }

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((r) => {
          // La caja se guarda cada vez que se abre con internet (con la sesión y la caja de ese momento).
          if (r.ok && url.pathname === PAGINA_CAJA && !r.redirected) caches.open(VERSION).then((c) => c.put(PAGINA_CAJA, r.clone()))
          return r
        })
        .catch(() =>
          caches.open(VERSION).then((c) =>
            url.pathname === PAGINA_CAJA ? c.match(PAGINA_CAJA).then((r) => r || c.match(SIN_CONEXION)) : c.match(SIN_CONEXION),
          ),
        ),
    )
  }
})
