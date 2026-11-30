// src/view/room-toast.ts
/** How long a toast stays up, and how many stack. */
var ROOM_TOAST_MS = 4e3;
/** The toasts on screen, newest first. A fourth pushes the oldest out; time and the player take the rest away. */
var RoomToastQueue = class {
	#toasts = [];
	#nextId = 1;
	#listeners = /* @__PURE__ */ new Set();
	get toasts() {
		return this.#toasts;
	}
	/** Shows a change; a person leaving who has a toast up for joining replaces it rather than stacking a second line. */
	push(change, now) {
		const rest = this.#toasts.filter((t) => t.change.id !== change.id);
		this.#toasts = [{
			id: this.#nextId++,
			change,
			shownAt: now
		}, ...rest].slice(0, 3);
		this.#changed();
	}
	/** Removes toasts whose time is up. True when any went. */
	expire(now) {
		const kept = this.#toasts.filter((t) => now - t.shownAt < ROOM_TOAST_MS);
		if (kept.length === this.#toasts.length) return false;
		this.#toasts = kept;
		this.#changed();
		return true;
	}
	dismiss(id) {
		const kept = this.#toasts.filter((t) => t.id !== id);
		if (kept.length === this.#toasts.length) return;
		this.#toasts = kept;
		this.#changed();
	}
	/** The keyboard's and the pad's dismiss: the newest toast, the one on top. */
	dismissTop() {
		const top = this.#toasts[0];
		if (top) this.dismiss(top.id);
	}
	clear() {
		if (this.#toasts.length === 0) return;
		this.#toasts = [];
		this.#changed();
	}
	/** Calls `listener` whenever the set of toasts changes. Returns the unsubscribe. */
	subscribe(listener) {
		this.#listeners.add(listener);
		return () => this.#listeners.delete(listener);
	}
	#changed() {
		for (const listener of [...this.#listeners]) listener();
	}
};
/** The one queue the app uses. */
var roomToasts = new RoomToastQueue();
/** The strip each toast is drawn on at this screen size, newest first (index 0 on top). */
function roomToastRects(width, count) {
	const phone = width < 600;
	const margin = phone ? 8 : 16;
	const w = phone ? width - 2 * margin : Math.min(340, width - 2 * margin);
	const top = phone ? 64 : 76;
	const x = phone ? margin : width - margin - w;
	return Array.from({ length: count }, (_, i) => ({
		x,
		y: top + i * 68,
		width: w,
		height: 60
	}));
}
/**
* One moment of a toast: its alpha and how far it still has to slide into place (0 at rest, 1 fully off to the side;
* a phone's toasts come down from above instead, the scene reads which). Reduced motion: no slide, no fade.
*/
function roomToastFrameAt(elapsedMs, reducedMotion) {
	if (reducedMotion) return {
		alpha: 1,
		slide: 0
	};
	if (elapsedMs < 220) {
		const t = Math.max(0, elapsedMs) / 220;
		return {
			alpha: t,
			slide: (1 - t) * (1 - t)
		};
	}
	const outStart = 3740;
	if (elapsedMs > outStart) return {
		alpha: Math.max(0, 1 - (elapsedMs - outStart) / 260),
		slide: 0
	};
	return {
		alpha: 1,
		slide: 0
	};
}
export { roomToastRects as n, roomToasts as r, roomToastFrameAt as t };
