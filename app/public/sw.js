/* MezTap offline shell. App data lives in IndexedDB, never in this cache. */
const CACHE = 'meztap-shell-v1'
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/icon.svg']

async function installShell() {
  const cache = await caches.open(CACHE)
  await cache.addAll(SHELL)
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

async function fetchAndCache(request, cached) {
  try {
    const response = await fetch(request)
    if (response.ok) {
      await cacheResponse(request, response.clone())
    }
    return response
  } catch {
    return cached
  }
}

async function handleFetch(request) {
  if (request.mode === 'navigate') {
    try {
      return await fetch(request)
    } catch {
      return caches.match('/index.html')
    }
  }
  const cached = await caches.match(request)
  const network = fetchAndCache(request, cached)
  return cached || network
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
  event.respondWith(handleFetch(request))
})
