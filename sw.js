/* Service Worker — Hafd al-Qur'an
   Stratégie :
   - App shell (HTML, manifest, icônes) : cache-first + revalidation
   - API AlQuran Cloud : network-first, fallback cache
   - Audio everyayah / mp3quran / qurancdn : cache-first (géré aussi par downloadRange)
*/
const VERSION = "hafd-v5";
const SHELL = `${VERSION}-shell`;
const API   = `${VERSION}-api`;
const AUDIO = `${VERSION}-audio`;

const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest"
];

const SHELL_HOSTS = [location.host];
const API_HOSTS   = ["api.alquran.cloud"];
const AUDIO_HOSTS = [
  "everyayah.com",
  "cdn.mp3quran.net",
  "audio.qurancdn.com"
];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(SHELL)
      .then(c => c.addAll(SHELL_ASSETS).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter(k => !k.startsWith(VERSION)).map(k => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

self.addEventListener("message", e => {
  if (e.data === "skipWaiting") self.skipWaiting();
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.protocol !== "http:" && url.protocol !== "https:") return;

  // 1) API : network-first, cache en secours
  if (API_HOSTS.includes(url.hostname)) {
    event.respondWith(networkFirst(req, API));
    return;
  }

  // 2) Audio : cache-first (les téléchargements offline passent par caches)
  if (AUDIO_HOSTS.some(h => url.hostname.endsWith(h))) {
    event.respondWith(cacheFirst(req, AUDIO));
    return;
  }

  // 3) App shell : cache-first + revalidation en arrière-plan
  if (SHELL_HOSTS.includes(url.hostname)) {
    event.respondWith(staleWhileRevalidate(req, SHELL));
    return;
  }

  // 4) Autres : réseau direct
});

async function networkFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(req);
    if (res && res.ok) cache.put(req, res.clone());
    return res;
  } catch (e) {
    const cached = await cache.match(req);
    if (cached) return cached;
    return new Response(JSON.stringify({ error: "offline" }), {
      status: 503, headers: { "Content-Type": "application/json" }
    });
  }
}

async function cacheFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req, { ignoreVary: true });
  if (hit) return hit;
  try {
    const res = await fetch(req);
    if (res && res.ok) cache.put(req, res.clone());
    return res;
  } catch (e) {
    return new Response("", { status: 504 });
  }
}

async function staleWhileRevalidate(req, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req);
  const network = fetch(req)
    .then(res => {
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    })
    .catch(() => null);
  if (hit) return hit;
  const res = await network;
  return res || new Response("", { status: 504 });
}