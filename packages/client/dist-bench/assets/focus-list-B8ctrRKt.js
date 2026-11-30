// src/view/focus-list.ts
/**
* A stop's ring rect inside a scrolling `view`: clipped to it while partly in view, so the ring never floats over what
* sits above or below the column. Wholly out of view it keeps its true place (above or below the column), so the arrow
* keys still find the neighbour in that direction instead of a 1px sliver at the column's edge.
*/
function clipToView(rect, view) {
	const top = Math.max(rect.y, view.y);
	const bottom = Math.min(rect.y + rect.height, view.y + view.height);
	if (bottom <= top) return rect;
	return {
		x: rect.x,
		y: top,
		width: rect.width,
		height: bottom - top
	};
}
/** Pixels to scroll (positive down) to bring `rect` fully into `view`; a stop taller than the view aligns its top. */
function revealDelta(rect, view) {
	if (rect.y < view.y || rect.height > view.height) return rect.y - view.y;
	const overshoot = rect.y + rect.height - (view.y + view.height);
	return overshoot > 0 ? overshoot : 0;
}
/** PageUp / PageDown: the row `step` places on from `at` (or from the matching end with nothing focused), clamped. */
function pageTarget(rows, at, direction, step) {
	if (rows.length === 0) return void 0;
	const here = at === null ? direction === 1 ? -1 : rows.length : rows.indexOf(at);
	return rows[Math.min(rows.length - 1, Math.max(0, here + direction * step))];
}
/**
* LB / RB: forward goes to the first family start after `at` (the last one at the end); back goes to the nearest start
* before `at` (the first one at the beginning), so from inside a family it goes to that family's own start.
*/
function familyTarget(starts, at, direction) {
	const from = at ?? -1;
	if (direction === 1) return starts.find((i) => i > from) ?? starts.at(-1);
	return [...starts].reverse().find((i) => i < from) ?? starts[0];
}
export { revealDelta as i, familyTarget as n, pageTarget as r, clipToView as t };
