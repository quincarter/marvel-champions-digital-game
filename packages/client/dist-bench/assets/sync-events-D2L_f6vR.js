// src/sync/sync-events.ts
/**
* A tiny signal that lives in the entry chunk so screens can listen for "a sync brought in saves from another device"
* without importing the sync code itself (which loads after the first paint, `main.ts`).
*/
var listeners = /* @__PURE__ */ new Set();
function onSyncApplied(listener) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}
function emitSyncApplied() {
	for (const listener of [...listeners]) try {
		listener();
	} catch {}
}
export { onSyncApplied as n, emitSyncApplied as t };
