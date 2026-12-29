// Service Worker — Apprendre le Coran (Hafd al-Qur'an) — v7
const CACHE_STATIC = "easy-coran-static-v7";
const CACHE_AUDIO  = "easy-coran-v6"; // doit correspondre à CACHE_NAME dans index.html

const STATIC_FILES = [
  "./",
  "./index.html"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_STATIC)
      .then(cache => cache.addAll(STATIC_FILES).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k !== CACHE_STATIC && k !== CACHE_AUDIO)
          .map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  const isAudio =
    url.hostname.includes("everyayah.com") ||
    url.hostname.includes("mp3quran.net") ||
    url.hostname.includes("qurancdn.com");

  if (isAudio) {
    event.respondWith(
      caches.open(CACHE_AUDIO).then(cache =>
        cache.match(req).then(hit => {
          if (hit) return hit;
          return fetch(req).then(res => {
            if (res && res.ok) {
              cache.put(req, res.clone()).catch(() => {});
            }
            return res;
          }).catch(() => hit);
        })
      )
    );
    return;
  }

  const isAPI =
    url.hostname.includes("api.alquran.cloud") ||
    url.hostname.includes("api.aladhan.com");

  if (isAPI) {
    event.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE_STATIC).then(c => c.put(req, copy)).catch(() => {});
        return res;
      }).catch(() => caches.match(req))
    );
    return;
  }

  event.respondWith(
    fetch(req).then(res => {
      if (res && res.ok && req.destination !== "document") {
        const copy = res.clone();
        caches.open(CACHE_STATIC).then(c => c.put(req, copy)).catch(() => {});
      }
      return res;
    }).catch(() =>
      caches.match(req).then(hit => hit || caches.match("./index.html"))
    )
  );
});

self.addEventListener("message", event => {
  if (event.data === "SKIP_WAITING") {
    self.skipWaiting();
  }
});