/*
 * Lets the app open without a connection. The page itself always comes from the network
 * when possible, so a new version shows at once. Files under /assets/ have a hash in their
 * name and never change, so those come from the cache. Data is not handled here: Firestore
 * keeps its own offline copy.
 */
const CACHE = 'app-v1'
const PAGE = '/'
const SLOW_MS = 4000

/** Keeps the page together with exactly the files it needs, and drops older ones. */
async function storePage(response) {
  const html = await response.clone().text()
  const assets = [...new Set(html.match(/\/assets\/[^"']+/g) ?? [])]
  const cache = await caches.open(CACHE)
  for (const path of assets) if (!(await cache.match(path))) await cache.add(path)
  await cache.put(PAGE, response)
  for (const request of await cache.keys()) {
    const { pathname } = new URL(request.url)
    if (pathname.startsWith('/assets/') && !assets.includes(pathname)) await cache.delete(request)
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    fetch(PAGE, { cache: 'reload' })
      .then((response) => {
        if (!response.ok) throw new Error('The page could not be loaded')
        return storePage(response)
      })
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  )
})

async function openPage(event) {
  const network = fetch(event.request).then((response) => {
    // Storing may fail, for example when the phone is full. The page still opens.
    if (response.ok) event.waitUntil(storePage(response.clone()).catch(() => {}))
    return response
  })
  const saved = await caches.match(PAGE)
  if (!saved) return network
  const slow = new Promise((resolve) => setTimeout(() => resolve(saved), SLOW_MS))
  return Promise.race([network.catch(() => saved), slow])
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return
  if (event.request.mode === 'navigate' && url.pathname === PAGE) {
    event.respondWith(openPage(event))
  } else if (url.pathname.startsWith('/assets/')) {
    event.respondWith(caches.match(event.request).then((saved) => saved ?? fetch(event.request)))
  }
})
