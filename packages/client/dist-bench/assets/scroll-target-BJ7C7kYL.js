// src/dom/scroll-target.ts
/**
* The focus-aware scrolling contract. A screen with several scroll areas (the page, a column, a call's own list) scrolls the one
* that holds the control the focus route is on, never "the first one":
*
* - An element that scrolls exposes `scrollers` (or a `scroller`) as public getters; a parent asks the child, and never queries
*   into a child's shadow root.
* - `scrollerHolding(target, scrollers)` picks, among them, the INNERMOST one that contains `target` in the composed tree (across
*   shadow roots and slots): a nested scroller wins over the area around it. With none holding it, `fallback` (the first).
*/
/** The composed parent: through a slot to its assigned content's host, out of a shadow root to its host. */
function composedParent(node) {
	const slot = node.assignedSlot;
	if (slot) return slot;
	return node.parentNode ?? node.host ?? null;
}
/** Whether `inner` is `outer` or sits inside it in the composed tree (through shadow roots and slots). */
function composedContains(outer, inner) {
	for (let node = inner; node; node = composedParent(node)) if (node === outer) return true;
	return false;
}
/** The innermost of `scrollers` that holds `target`; the first scroller when none does (or no target). */
function scrollerHolding(target, scrollers) {
	if (target) {
		const holding = scrollers.filter((scroller) => composedContains(scroller, target));
		const innermost = holding.find((one) => !holding.some((other) => other !== one && composedContains(one, other)));
		if (innermost) return innermost;
	}
	return scrollers[0] ?? null;
}
export { scrollerHolding as t };
