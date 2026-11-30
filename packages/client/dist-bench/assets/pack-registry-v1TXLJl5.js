// src/packs/pack-registry.ts
var loaded = [];
var listeners = /* @__PURE__ */ new Set();
/** Every loaded pack, in install order. The same array until `setLoadedPacks` replaces it. */
function loadedPacks() {
	return loaded;
}
function setLoadedPacks(packs) {
	if (loaded.length === 0 && packs.length === 0) {
		loaded = packs;
		return;
	}
	loaded = packs;
	for (const listener of [...listeners]) listener(packs);
}
/** Calls `listener` after each change; returns the unsubscribe. */
function onLoadedPacksChange(listener) {
	listeners.add(listener);
	return () => void listeners.delete(listener);
}
export { onLoadedPacksChange as n, setLoadedPacks as r, loadedPacks as t };
