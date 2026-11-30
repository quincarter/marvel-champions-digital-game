// src/ui/press-shield.ts
/** Adds `child` to the plugin's live hit-test list now, unless it is already there. */
function insertAtOnce(plugin, child) {
	if (plugin._list.includes(child)) return;
	const queued = plugin._pendingInsertion.indexOf(child);
	if (queued >= 0) plugin._pendingInsertion.splice(queued, 1);
	plugin._list = plugin._list.concat(child);
}
/** A full-screen interactive zone that takes every press that reaches it, hittable from the moment it exists. */
function addPressShield(scene, rect) {
	const zone = scene.add.zone(rect.x, rect.y, rect.width, rect.height).setOrigin(0, 0).setInteractive();
	insertAtOnce(scene.input, zone);
	return zone;
}
export { addPressShield as t };
