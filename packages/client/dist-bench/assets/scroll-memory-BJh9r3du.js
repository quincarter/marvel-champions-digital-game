// src/dom/scroll-memory.ts
/**
* Where each of a screen's lists was scrolled to, by what it shows (a store tab's grid under its filter, a pack's gallery, a
* stats tab or hero): kept across the redraws a tab or a page makes, and across visits.
*
* One `ScrollMemory` belongs to one owner (the Mod Store scene, handed down through the page), never to the module, so two
* stores, or a store and a test, cannot reuse each other's offsets. It is bounded (the oldest list is forgotten first) and
* `clear()` drops it all (the store's content changed under it).
*/
var ScrollMemory = class {
	#offsets = /* @__PURE__ */ new Map();
	#max;
	constructor(max = 64) {
		this.#max = Math.max(1, max);
	}
	/** How many lists are remembered. */
	get size() {
		return this.#offsets.size;
	}
	/** Where list `id` was left (0 for one never seen). */
	get(id) {
		return this.#offsets.get(id) ?? 0;
	}
	/** Remembers `top` for list `id`; an empty id is a list that is not remembered. */
	keep(id, top) {
		if (id === "") return;
		this.#offsets.delete(id);
		this.#offsets.set(id, Math.max(0, top));
		while (this.#offsets.size > this.#max) this.#offsets.delete(this.#offsets.keys().next().value);
	}
	/** Sends list `id` back to its top (a new filter). */
	reset(id) {
		this.keep(id, 0);
	}
	clear() {
		this.#offsets.clear();
	}
};
export { ScrollMemory as t };
