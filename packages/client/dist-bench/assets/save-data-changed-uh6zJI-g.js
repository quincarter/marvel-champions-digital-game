// src/sync/save-data-changed.ts
var listeners = /* @__PURE__ */ new Set();
/** Subscribes to changes; returns the unsubscribe function. */
function onSaveDataChanged(listener) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}
/** Tells listeners that save data changed. A listener that throws never breaks the write that called this. */
function notifySaveDataChanged(reason) {
	for (const listener of [...listeners]) try {
		listener(reason);
	} catch {}
}
export { onSaveDataChanged as n, notifySaveDataChanged as t };
