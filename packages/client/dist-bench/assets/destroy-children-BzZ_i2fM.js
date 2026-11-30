// src/ui/destroy-children.ts
function destroyChildren(scene) {
	for (const child of [...scene.children.list]) child.destroy();
}
export { destroyChildren as t };
