// Offline use: the 3D library is kept from the first visit, other pages once they have been opened.
// The pages of a lesson are kept when it is first opened; the lesson itself is in the page's own storage (lib/keep.ts).
// Pages always come from the network when there is one, so a new release shows at once. Nothing from the API is kept here.
const PAGES = "pages-4", FILES = "files-3", MOST_FILES = 260;
const MODELS = ["heart", "cell", "solar", "dna", "earth", "neuron", "eye", "volcano", "atom", "light", "magnet", "salt", "water", "network"];
const FIRST = ["/", "/explore", "/me", ...MODELS.map((id) => `/explore/${id}`)];

async function keepPage(path) {
  const res = await fetch(path);
  if (!res.ok) return;
  const html = await res.clone().text(), files = await caches.open(FILES);
  await (await caches.open(PAGES)).put(path, res);
  const needed = new Set([...html.matchAll(/\/_next\/static\/[^"'\\ )]+/g)].map((m) => m[0]));
  await Promise.allSettled([...needed].map(async (url) => (await files.match(url)) || files.add(url)));
}
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil((async () => {
  for (const path of FIRST) await keepPage(path).catch(() => {});
  await (await caches.open(FILES)).addAll(MODELS.map((id) => `/models/${id}.webp`)).catch(() => {});
})()); });
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const name of await caches.keys()) if (![PAGES, FILES].includes(name)) await caches.delete(name);
  await self.clients.claim();
})()));

// A lesson was opened: fetch every page that shows it, so each opens later without internet.
self.addEventListener("message", (e) => {
  const paths = Array.isArray(e.data?.keep) ? e.data.keep.filter((p) => /^\/((class|board)\/[A-Za-z0-9/]+|reading)$/.test(p)) : [];
  const files = Array.isArray(e.data?.files) ? e.data.files.filter((f) => /^\/_next\/static\/[^?#]+$/.test(f)) : [];
  if (paths.length) e.waitUntil(Promise.allSettled(paths.map(keepPage)));
  if (files.length) e.waitUntil(Promise.allSettled(files.map((f) => file(new Request(f)))));
});

async function page(request) {
  const cache = await caches.open(PAGES), path = new URL(request.url).pathname;
  try {
    const res = await fetch(request);
    if (res.ok && !res.redirected) await cache.put(path, res.clone());
    return res;
  } catch (e) {
    const kept = (await cache.match(path)) || (await cache.match("/explore"));
    if (kept) return kept;
    throw e;
  }
}
async function file(request) {
  const cache = await caches.open(FILES), kept = await cache.match(request);
  if (kept) return kept;
  const res = await fetch(request);
  if (res.ok) {
    await cache.put(request, res.clone());
    const keys = await cache.keys(); // old releases go first
    await Promise.all(keys.slice(0, Math.max(0, keys.length - MOST_FILES)).map((k) => cache.delete(k)));
  }
  return res;
}
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  if (e.request.mode === "navigate") e.respondWith(page(e.request));
  else if (/^\/(_next\/static|models|planets|ready)\//.test(url.pathname)) e.respondWith(file(e.request));
});
