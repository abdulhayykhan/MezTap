/* MezTap offline shell. App data lives in IndexedDB, never in this cache. */
const CACHE = 'meztap-shell-v2'
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/icons/icon.svg']

async function installShell() {
  const cache = await caches.open(CACHE)
  await Promise.allSettled(SHELL.map((url) => cache.add(url)))
  await self.skipWaiting()
}

async function activateShell() {
  const keys = await caches.keys()
  await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
  await self.clients.claim()
}

async function cacheResponse(request, response) {
  try {
    const cache = await caches.open(CACHE)
    await cache.put(request, response)
  } catch {
    // A failed cache write must never break the network response.
  }
}

async function fetchAndCache(request) {
  const response = await fetch(request)
  if (response.ok) {
    await cacheResponse(request, response.clone())
  }
  return response
}

async function handleFetch(event) {
  const { request } = event
  if (request.mode === 'navigate') {
    try {
      const response = await fetch(request)
      if (response.ok) event.waitUntil(cacheResponse('/index.html', response.clone()))
      return response
    } catch {
      const cached = await caches.match('/index.html')
      if (cached) return cached
      return caches.match('/')
    }
  }
  const cached = await caches.match(request)
  const revalidate = fetchAndCache(request).catch(() => cached)
  if (cached) {
    event.waitUntil(revalidate)
    return cached
  }
  return revalidate
}

self.addEventListener('install', (event) => {
  event.waitUntil(installShell())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(activateShell())
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  event.respondWith(handleFetch(event))
})
