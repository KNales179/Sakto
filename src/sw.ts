/// <reference lib="webworker" />
// Sakto's service worker: the app shell is precached at install; the town pack is served from its own cache
// (filled by src/pack/store.ts), with HTTP range support for the map file. Nothing here talks to other sites.
import { clientsClaim } from 'workbox-core'
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching'
import { createPartialResponse } from 'workbox-range-requests'
import { NavigationRoute, registerRoute } from 'workbox-routing'
import { FRESH, PACK_CACHE } from './pack/store.ts'

declare const self: ServiceWorkerGlobalScope

// The first install takes over the open page at once, so the very first visit already works offline afterwards.
clientsClaim()
precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()
registerRoute(new NavigationRoute(createHandlerBoundToURL('/index.html')))

registerRoute(
  ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/packs/') && !url.searchParams.has(FRESH),
  async ({ request, url }) => {
    const hit = await (await caches.open(PACK_CACHE)).match(url.origin + url.pathname)
    if (!hit) return fetch(request)
    return request.headers.has('range') ? createPartialResponse(request, hit) : hit
  },
)

self.addEventListener('message', (e) => {
  if (e.data?.type === 'SKIP_WAITING') void self.skipWaiting()
})
