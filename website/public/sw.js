// The service worker: a small script the browser keeps between visits. It sits between the
// page and the network and answers from saved copies, which is why the site opens offline.
// The build fills in the version and the two file lists (see vite.config.js).
const VERSION = '__VERSION__';
const APP_FILES = ['__APP_FILES__'];
const RUNTIME_FILES = ['__RUNTIME_FILES__'];
const APP_CACHE = `sat-coach-app-${VERSION}`;
const RUNTIME_CACHE = `sat-coach-runtime-${VERSION}`;

const cachesNamed = async (prefix) => (await caches.keys()).filter((name) => name.startsWith(prefix));

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const fresh = (files) => files.map((f) => new Request(f, { cache: 'reload' }));
      await (await caches.open(APP_CACHE)).addAll(fresh(APP_FILES));
      // Someone who already has the model needs the matching engine to keep working offline.
      if ((await cachesNamed('sat-coach-runtime-')).length) {
        await (await caches.open(RUNTIME_CACHE)).addAll(fresh(RUNTIME_FILES));
      }
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const old = [...(await cachesNamed('sat-coach-app-')), ...(await cachesNamed('sat-coach-runtime-'))];
      await Promise.all(old.filter((n) => n !== APP_CACHE && n !== RUNTIME_CACHE).map((n) => caches.delete(n)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  // Model files come from another site and are stored by src/ai/model-store.js, not here.
  if (request.method !== 'GET' || url.origin !== location.origin) return;

  event.respondWith(
    (async () => {
      const app = await caches.open(APP_CACHE);
      if (request.mode === 'navigate') return (await app.match('./', { ignoreVary: true })) ?? fetch(request);
      const isRuntime = RUNTIME_FILES.some((f) => url.href === new URL(f, self.registration.scope).href);
      const cache = isRuntime ? await caches.open(RUNTIME_CACHE) : app;
      // Our own files never differ by request headers, so a "Vary" header must not cause a miss.
      const saved = await cache.match(request, { ignoreSearch: true, ignoreVary: true });
      if (saved) return saved;
      const response = await fetch(request);
      if (isRuntime && response.status === 200) await cache.put(request, response.clone());
      return response;
    })(),
  );
});
