self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  // Mantém as requisições de API sempre online e atualizadas
  event.respondWith(fetch(event.request));
});
