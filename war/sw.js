// Jeff's AI War Room service worker.
// Network-first for the page shell only. Room API and video calls are cross-origin POSTs and are
// never intercepted or cached, so no messages or codes enter this cache.
const CACHE = "nova-rooms-war-v10";
const CACHE_PREFIX = "nova-rooms-war-";
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./icon-180.png", "./icon-192.png", "./icon-512.png", "./avatars/nova.png", "./avatars/ollie.png", "./avatars/felix.png", "./avatars/nova.svg", "./avatars/j-claude.svg", "./avatars/j-gemini.svg", "./avatars/jeff.svg", "./avatars/j-grok.svg", "./avatars/j-manus.svg"];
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

/* Web Push: one notification per room (tag), latest message wins. Tapping
   focuses the app on the right tab, or cold-starts it there. */
self.addEventListener("push", event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch {}
  const room = data.room === "social" ? "social" : "war";
  const project = room === "war" && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(data.project || "") ? data.project : null;
  event.waitUntil(self.registration.showNotification(data.title || "Chat room", {
    body: data.body || "New message",
    icon: "./icon-192.png",
    badge: "./icon-192.png",
    tag: data.tag || `muse-chat-${room}`,
    renotify: true,
    timestamp: Date.now(),
    data: {room, project, messageId: data.messageId || null},
  }));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const room = event.notification.data && event.notification.data.room === "social" ? "social" : "war";
  const project = room === "war" && event.notification.data && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(event.notification.data.project || "") ? event.notification.data.project : null;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({type: "window", includeUncontrolled: true});
    const app = windows.find(c => ["/nova-rooms/war/","/nova-rooms/war/index.html"].some(p => new URL(c.url).pathname.endsWith(p)));
    if (app) {
      app.postMessage({type: "muse-chat-open-room", room, project});
      return app.focus();
    }
    return self.clients.openWindow(`./?room=${room}${project ? `&project=${encodeURIComponent(project)}` : ""}`);
  })());
});
