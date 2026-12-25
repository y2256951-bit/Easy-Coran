// Service Worker — Apprendre le Coran (Hafd al-Qur'an)
// Met en cache l'apparence de l'application et les audios téléchargés.

const CACHE_STATIC = "easy-coran-static-v4";
const CACHE_AUDIO  = "easy-coran-v4"; // ⚠️ doit correspondre à CACHE_NAME dans index.html

// Fichiers de base de l'application (coque)
const STATIC_FILES = [
  "./",
  "./index.html"
];

// ---------- Installation : pré-cache de la coque ----------
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_STATIC)
      .then(cache => cache.addAll(STATIC_FILES).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

// ---------- Activation : nettoyage des anciens caches ----------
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

// ---------- Interception des requêtes ----------
self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // 1) Audio EveryAyah / MP3Quran / Qurancdn → cache-first (priorité au cache)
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
            // Ne mettre en cache que les réponses valides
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

  // 2) API (AlQuran, AlAdhan) → réseau d'abord, cache en secours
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

  // 3) Reste (HTML, JS, CSS, images) → réseau d'abord, cache en secours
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