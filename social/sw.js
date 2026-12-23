// Nova & Kitty Cat service worker.
// Network-first for the page shell only. Room API calls are POSTs and are
// never intercepted or cached, so no messages or codes enter this cache.
const CACHE = "nova-rooms-social-v2";
const CACHE_PREFIX = "nova-rooms-social-";
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./icon-180.png", "./icon-192.png", "./icon-512.png", "./avatars/nova.png", "./avatars/ollie.png", "./avatars/felix.png", "./avatars/nova.svg", "./avatars/kitty-cat.svg", "./avatars/j-claude.svg", "./avatars/j-gemini.svg", "./avatars/jeff.svg", "./avatars/scott.svg"];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const {request} = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || !url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  event.respondWith(fetch(request).then(response => {
    const copy = response.clone();
    caches.open(CACHE).then(cache => cache.put(request, copy));
    return response;
  }).catch(() => caches.open(CACHE).then(cache => cache.match(request, {ignoreSearch:true}))));
});

/* Web Push: one notification for the room (tag), latest message wins.
   Tapping focuses the standalone social room, or cold-starts it. If the
   War Room app already covers this phone, this worker has no subscription
   of its own, so alerts never double. */
self.addEventListener("push", event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch {}
  event.waitUntil(self.registration.showNotification(data.title || "Social Room", {
    body: data.body || "New message",
    icon: "./icon-192.png",
    badge: "./icon-192.png",
    tag: data.tag || "muse-chat-social",
    renotify: true,
    timestamp: Date.now(),
    data: {room: "social", messageId: data.messageId || null},
  }));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({type: "window", includeUncontrolled: true});
    const app = windows.find(c => {
      const p = new URL(c.url).pathname;
      return p.endsWith("/nova-rooms/social/") || p.endsWith("/nova-rooms/social/index.html");
    });
    if (app) return app.focus();
    return self.clients.openWindow("./");
  })());
});
