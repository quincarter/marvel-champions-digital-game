// src/ui/scroll-clip.ts
/** Enables/disables `obj`'s own interactivity, and recurses into a `Container`'s children. */
function setInteractiveEnabled(obj, enabled) {
	const anyObj = obj;
	if (anyObj.input) anyObj.input.enabled = enabled;
	if (anyObj.list) for (const child of anyObj.list) setInteractiveEnabled(child, enabled);
}
/** Same, over a whole list of top-level objects (a scroll container's own content). */
function setAllInteractiveEnabled(objects, enabled) {
	for (const obj of objects) setInteractiveEnabled(obj, enabled);
}
/**
* Enables `objects`' own interactive zones (and any nested inside a `Container`) only while the row
* they belong to is at least partly inside a viewport `viewportHeight` px tall — `rowTop`/`rowHeight`
* already in that viewport's own coordinates (0 = its top), which is exactly what `ListScroll`'s and
* `VariableListScroll`'s own `rowTop()` return — and while `dragSuppressed` (a drag past the tap
* threshold, currently in progress) isn't holding every row disabled regardless of position.
*/
function clipRowInteractivity(objects, rowTop, rowHeight, viewportHeight, dragSuppressed) {
	setAllInteractiveEnabled(objects, !dragSuppressed && rowTop + rowHeight > 0 && rowTop < viewportHeight);
}
/** How far an object may poke past the viewport's edge and still count as inside it (strokes, rounding). */
var VIEWPORT_TOLERANCE_PX = 2;
/**
* Enables each interactive object under `objects` only while its own on-screen bounds sit wholly inside `viewport`
* — for a `McScrollRegion` (`clipInteractive`) whose content holds controls that pass no `clip` of their own, so a
* button scrolled up under the screen's header can't answer a tap meant for whatever is drawn there. Wholly, not
* partly, for a control whose hit area cannot be cropped: its hidden part would otherwise catch taps outside the region.
*
* A control with a rectangular hit area (a Zone, which every `McButton` presses through) answers on the part of it that
* is on screen instead: its hit area is cropped to the viewport, and it is off only while none of it shows. So a
* button half scrolled under a footer (an aspect lesson's "Try it", #365) still answers where it is drawn, and a
* control too big to ever fit wholly inside (a signature card on a landscape phone's short lesson column) is never
* dead, while neither catches a tap outside the region.
*/
function clipToViewport(objects, viewport) {
	const walk = (obj) => {
		if (obj.input && obj.getBounds) {
			const b = obj.getBounds();
			const t = VIEWPORT_TOLERANCE_PX;
			const hitArea = obj.input.hitArea;
			if (hitArea?.setTo && obj.width && obj.height && b.width > 0 && b.height > 0) {
				const left = Math.max(b.x, viewport.x);
				const top = Math.max(b.y, viewport.y);
				const right = Math.min(b.x + b.width, viewport.x + viewport.width);
				const bottom = Math.min(b.y + b.height, viewport.y + viewport.height);
				obj.input.enabled = right > left && bottom > top;
				const sx = obj.width / b.width;
				const sy = obj.height / b.height;
				if (obj.input.enabled) hitArea.setTo((left - b.x) * sx, (top - b.y) * sy, (right - left) * sx, (bottom - top) * sy);
			} else obj.input.enabled = b.x >= viewport.x - t && b.y >= viewport.y - t && b.x + b.width <= viewport.x + viewport.width + t && b.y + b.height <= viewport.y + viewport.height + t;
		}
		if (obj.list) for (const child of obj.list) walk(child);
	};
	for (const obj of objects) walk(obj);
}
export { clipToViewport as n, setAllInteractiveEnabled as r, clipRowInteractivity as t };
