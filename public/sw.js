/* Narrow cold-start fallback for app document navigations only. */
const CACHE_NAME = "chesswink-wake-v1";
const WAKE_FILES = ["/start/index.html"];
const APP_DOCUMENT_MARKER = "chesswink-document-v1";
const NETWORK_DEADLINE_MS = 8000;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(WAKE_FILES)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((key) => key.startsWith("chesswink-wake-") && key !== CACHE_NAME)
        .map((key) => caches.delete(key)),
    )).then(() => self.clients.claim()),
  );
});

function isAppDocument(url) {
  if (url.origin !== self.location.origin) return false;
  const path = url.pathname.replace(/\/+$/, "") || "/";
  return path === "/" || path === "/play" || /^\/play\/[a-z0-9-]+$/i.test(path) ||
    ["/games", "/friends", "/friends/room", "/puzzles", "/bots"].includes(path);
}

function isConfirmedAppHtml(response) {
  return response.status === 200 &&
    /(?:^|;)\s*text\/html(?:;|$)/i.test(response.headers.get("content-type") || "") &&
    response.headers.get("x-chesswink-document") === APP_DOCUMENT_MARKER;
}

async function wakeResponse(requestUrl) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match("/start/index.html");
  if (!cached) return Response.error();
  const html = (await cached.text()).replace(
    "</head>",
    '<meta name="chesswink-wake-fallback"></head>',
  );
  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-ChessWink-Wake": "cold-start",
    },
  });
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || request.mode !== "navigate") return;
  const requestUrl = new URL(request.url);
  if (!isAppDocument(requestUrl)) return;

  event.respondWith((async () => {
    const controller = new AbortController();
    let timeoutId;
    const deadline = new Promise((resolve) => {
      timeoutId = setTimeout(() => resolve(null), NETWORK_DEADLINE_MS);
    });
    const network = fetch(request, { signal: controller.signal }).catch(() => null);
    const response = await Promise.race([network, deadline]);
    if (!response) {
      controller.abort();
      return wakeResponse(requestUrl);
    }
    clearTimeout(timeoutId);
    const contentType = response.headers.get("content-type") || "";
    const unmarkedHtml = /(?:^|;)\s*text\/html(?:;|$)/i.test(contentType) &&
      response.headers.get("x-chesswink-document") !== APP_DOCUMENT_MARKER;
    const providerWake = unmarkedHtml &&
      (response.status === 200 || response.status === 502 || response.status === 503 || response.status === 504);
    if (isConfirmedAppHtml(response) || !providerWake) return response;
    return wakeResponse(requestUrl);
  })());
});
