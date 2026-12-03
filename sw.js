const CACHE_VERSION = "quokka-shell-v1";
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const ASSET_CACHE = "quokka-assets-v1";
const SHELL_FILES = ["./", "./index.html", "./manifest.json"];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    await cache.addAll(SHELL_FILES);
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key =>
      key.endsWith("-shell") && key !== SHELL_CACHE
    ).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("message", event => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== "GET") return;

  // 已明確下載並驗證的外部圖片，優先使用本機快取。
  if (url.origin !== self.location.origin) {
    event.respondWith((async () => {
      const assetCache = await caches.open(ASSET_CACHE);
      const cached = await assetCache.match(request);
      if (cached) return cached;
      return fetch(request);
    })());
    return;
  }

  // App 檔案採 cache-first；更新由設定頁觸發 registration.update()。
  if (url.origin === self.location.origin) {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL_CACHE);
      const cached = await cache.match(request);
      if (cached) return cached;

      const response = await fetch(request);

      if (response && response.ok) {
        cache.put(request, response.clone());
      }

      return response;
    })());
  }
});