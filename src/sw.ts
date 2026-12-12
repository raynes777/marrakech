/// <reference lib="webworker" />
import { precacheAndRoute, cleanupOutdatedCaches, createHandlerBoundToURL } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';

declare let self: ServiceWorkerGlobalScope & { __WB_MANIFEST: Array<{ url: string; revision: string | null }> };

// Tutta l'app (codice, font, pdf.js, icone) va in precache: dopo la prima apertura funziona offline.
cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')));

// L'aggiornamento parte solo quando l'utente tocca "Aggiorna".
// 'skip' è il messaggio che mandava la v1: così anche la v1 installata si aggiorna.
self.addEventListener('message', (event) => {
  const d = event.data;
  if (d === 'skip' || (d && d.type === 'SKIP_WAITING')) self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('marrakech-v')).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
