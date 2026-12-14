const key = 'lobby-shell-1'
self.addEventListener('install', (event) =>
  event.waitUntil(caches.open(key).then((cache) => cache.addAll(['/offline.html', '/icon.svg']))),
)
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (event) => {
  const r = event.request
  if (new URL(r.url).origin !== location.origin) return
  if (r.mode === 'navigate') event.respondWith(fetch(r).catch(() => caches.match('/offline.html')))
  else if (new URL(r.url).pathname === '/icon.svg')
    event.respondWith(caches.match('/icon.svg').then((v) => v || fetch(r)))
})
