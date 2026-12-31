const cacheName = 'herdora-field-v9'
const resources = [
  '/field',
  '/field.css',
  '/grove.woff',
  '/field.js',
  '/queue.mjs',
  '/field-vault.mjs',
  '/inter.woff2',
  '/favicon.svg',
]
self.addEventListener('install', (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName)
      for (const url of resources) {
        const response = await fetch(url, { cache: 'reload', credentials: 'omit' })
        if (
          !response.ok ||
          response.redirected ||
          (url === '/field' && response.headers.get('X-Herdora-Shell') !== 'field')
        )
          throw Error('Field shell unavailable')
        await cache.put(url, response)
      }
      await self.skipWaiting()
    })(),
  ),
)
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith('herdora-field-') && key !== cacheName) await caches.delete(key)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (
    e.request.method !== 'GET' ||
    url.origin !== location.origin ||
    !resources.includes(url.pathname)
  )
    return
  e.respondWith(
    caches.open(cacheName).then(async (c) => (await c.match(url.pathname)) || fetch(e.request)),
  )
})
