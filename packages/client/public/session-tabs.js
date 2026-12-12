/*
 * Says which pages of this origin are open, and nothing else (`src/save-data/open-tabs.ts` asks it before a save-data
 * import). It has no fetch handler and is registered for a path no page is at, so it never stands between the game and the
 * network.
 */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("message", (event) => {
  const answer = self.clients
    .matchAll({ includeUncontrolled: true, type: "window" })
    .then((pages) =>
      event.ports[0].postMessage(pages.filter((one) => one.frameType !== "nested").map((one) => one.url)),
    );
  event.waitUntil(answer);
});
