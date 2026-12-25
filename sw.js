// =========================================================
// Checker's Delight // sw.js
// =========================================================

const CACHE = "checkers-delight-v11";

const ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./manifest.json",
  "./icon.png",
  "./icon-192.png",
  "./icon-512.png",
  "./extras.css",
  "./leaks.json",
  "./extras.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        Promise.allSettled(
          ASSETS.map((url) =>
            fetch(url, { cache: "reload" }).then((res) =>
              res.ok ? cache.put(url, res) : null
            )
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // Não interfere em APIs externas nem em /api/shop
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  // Não intercepta áudio nem requisições Range (protege seek e Web Audio)
  if (
    req.headers.has("range") ||
    req.destination === "audio" ||
    /\.(mp3|wav|ogg|m4a|flac)$/i.test(url.pathname)
  ) {
    return;
  }

  // Shell do app: rede primeiro, cache como reserva offline
  const isAppShell =
    req.mode === "navigate" ||
    ["document", "style", "script"].includes(req.destination) ||
    url.pathname.endsWith("/manifest.json");

  if (isAppShell) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() =>
          caches.match(req).then((cached) => {
            if (cached) return cached;
            if (req.mode === "navigate") return caches.match("./index.html");
            return Response.error();
          })
        )
    );
    return;
  }

  // Ícones e estáticos locais: cache primeiro
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      });
    })
  );
});
