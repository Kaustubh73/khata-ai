const CACHE_NAME = 'khataai-shell-v2';

function getShellUrls() {
  const scope = self.registration.scope;
  return [
    new URL('./', scope).href,
    new URL('./index.html', scope).href,
    new URL('./manifest.webmanifest', scope).href,
    new URL('./icon.svg', scope).href,
  ];
}

function isApiPath(pathname) {
  return (
    pathname.includes('/api/parse') ||
    pathname.includes('/api/remind') ||
    pathname.startsWith('/api/')
  );
}

function isStaticAssetRequest(request, url) {
  if (['script', 'style', 'image', 'font', 'manifest'].includes(request.destination)) {
    return true;
  }
  return /\.(?:js|mjs|css|svg|png|jpg|jpeg|webp|ico|woff2?|ttf|webmanifest)$/i.test(url.pathname);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(getShellUrls()))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (isApiPath(url.pathname)) return;

  if (request.mode === 'navigate') {
    const scope = self.registration.scope;
    const indexUrl = new URL('./index.html', scope).href;
    const rootUrl = new URL('./', scope).href;

    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(indexUrl, copy))
              .catch(() => {});
          }
          return response;
        })
        .catch(() =>
          caches.match(indexUrl).then((cached) => cached || caches.match(rootUrl))
        )
    );
    return;
  }

  if (isStaticAssetRequest(request, url)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(request, copy))
              .catch(() => {});
          }
          return response;
        });
      })
    );
  }
});
