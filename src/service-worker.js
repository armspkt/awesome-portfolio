const pages = new Set(['/', '/about', '/experience', '/skill'])

function isPublicAsset(path) {
  return path.startsWith('/_next/static/') || path.startsWith('/scenes/') || /^\/static\/armmm-(400|800)\.webp$/.test(path)
}

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(async (keys) => {
      // Retain one offline fallback while the new page warms its versioned chunks.
      const previous = keys.filter((key) => key.startsWith('armm-portfolio-') && key !== cacheName).at(-1)
      const obsolete = keys.filter(
        (key) =>
          (key.startsWith('armm-portfolio-') && key !== cacheName && key !== previous) ||
          (key.startsWith('workbox-') && key.endsWith(self.registration.scope)),
      )
      await Promise.all(obsolete.map((key) => caches.delete(key)))
      await self.clients.claim()
    }),
  )
})

self.addEventListener('message', (event) => {
  if (event.data?.type !== 'cache-page' || !Array.isArray(event.data.urls)) return

  event.waitUntil(
    caches.open(cacheName).then((cache) =>
      Promise.allSettled(
        event.data.urls.map(async (value) => {
          const url = new URL(value, self.location.origin)
          if (url.origin !== self.location.origin || url.search) return
          if (!pages.has(url.pathname) && !isPublicAsset(url.pathname)) return

          const request = new Request(url, { cache: url.pathname.startsWith('/_next/static/') ? 'force-cache' : 'no-cache' })
          if (!(await cache.match(request))) await cache.add(request)
        }),
      ),
    ),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.search) return

  const isPage = request.mode === 'navigate' && pages.has(url.pathname)
  if (!isPage && !isPublicAsset(url.pathname)) return

  event.respondWith(
    // Next build assets have versioned URLs. Pages and public images reuse their URLs.
    fetch(request, url.pathname.startsWith('/_next/static/') ? undefined : { cache: 'no-cache' }).then(
      (response) => {
        if (response.ok && !response.redirected && response.status !== 206) {
          const copy = response.clone()
          event.waitUntil(
            caches.open(cacheName).then((cache) => cache.put(request, copy)).catch(console.error),
          )
        }
        return response
      },
      async () => {
        const cache = await caches.open(cacheName)
        const hit = await cache.match(request)
        if (hit) return hit
        const previous = (await caches.keys()).find((key) => key.startsWith('armm-portfolio-') && key !== cacheName)
        if (previous) return (await (await caches.open(previous)).match(request)) ?? Response.error()
        return Response.error()
      },
    ),
  )
})
