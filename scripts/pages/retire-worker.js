// Replace either historic worker URL. No application assets or private reads remain.
self.addEventListener("install", (event) =>
  event.waitUntil(self.skipWaiting()),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name.startsWith("lapis-maintenance-assets-"))
          await caches.delete(name);
      await self.clients.claim();
    })(),
  ),
);
