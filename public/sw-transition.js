// Imported by the generated service worker (see vite.config.ts).
//
// New versions normally wait until the learner taps Reload. Builds before
// that change replaced themselves automatically and have no Reload button,
// so a waiting version would never start for them. The marker cache records
// that a prompt-mode worker has run on this device; until it exists, the
// new worker takes over at once.
const MARKER = "etymon-prompt-mode";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.has(MARKER).then((seen) => {
      if (!seen) return self.skipWaiting();
    }),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.open(MARKER));
});
