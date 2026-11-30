// src/dom/top-bar-press.ts
/**
* Whether an `mc-press` that reached an `mc-top-bar` listener is the bar's own Back (or close) and not a control slotted into
* the bar (its `end` slot, `title-after`, a forwarded slot): a page listening on the bar for Back asks this first, so adding a
* header control can never close the screen. A slotted control is a light child of the bar (or sits under a slot that is), so
* a press from it has a child of the bar on its composed path; the bar's own buttons live in its shadow tree and never do.
*
* Call it from the listener bound on the bar itself (`event.currentTarget` is the bar).
*/
function isBarOwnPress(event) {
	const bar = event.currentTarget;
	if (!(bar instanceof Node)) return false;
	return !event.composedPath().some((node) => node !== bar && node instanceof Node && node.parentNode === bar);
}
export { isBarOwnPress as t };
