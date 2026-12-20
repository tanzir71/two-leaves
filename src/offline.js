// Scoped to this game's directory, even on a shared GitHub Pages origin.
const prefix = 'two-leaves:' + self.registration.scope + ':'
const version = prefix + '__VERSION__'
const files = __FILES__
self.addEventListener('install', (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(version)
      const old = await caches
        .keys()
        .then((keys) => keys.filter((k) => k.startsWith(prefix) && k !== version))
      const previous = old.length ? await caches.open(old.at(-1)) : null
      for (let i = 0; i < files.length; i += 8) {
        await Promise.all(
          files.slice(i, i + 8).map(async (file) => {
            const res = previous && file.startsWith('./world/') ? await previous.match(file) : null
            if (res) await cache.put(file, res)
            else await cache.add(new Request(file, { cache: 'reload' }))
          }),
        )
      }
      await self.skipWaiting()
    })(),
  ),
)
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== version) await caches.delete(key)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return
  e.respondWith(
    caches.open(version).then(async (cache) => {
      const hit = await cache.match(e.request.mode === 'navigate' ? './index.html' : e.request, {
        ignoreSearch: true,
        ignoreVary: true,
      })
      return hit || fetch(e.request)
    }),
  )
})
