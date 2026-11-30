import { n as onLoadedPacksChange } from "./pack-registry-v1TXLJl5.js";
// src/ui/pack-redraw.ts
/**
* Rebuilds a screen when the loaded packs change (docs/custom-content-packs.md §7.4). Installed packs load a moment after
* boot (validated in a worker) and again after an install or removal in the Mod Store, so a screen that lists heroes,
* decks or cards must draw again when the set changes under it. Unsubscribes when the scene shuts down.
*/
function rebuildOnPackChange(scene, rebuild) {
	const off = onLoadedPacksChange(() => {
		if (scene.sys.isActive()) rebuild();
	});
	scene.events.once("shutdown", off);
}
export { rebuildOnPackChange as t };
