// src/scenes/press-guard.ts
var POLL_MS = 50;
/** True while any connected pad has a button down. */
function anyPadButtonHeld() {
	return [...globalThis.navigator?.getGamepads?.() ?? []].some((pad) => pad?.buttons.some((button) => button.pressed));
}
var PressGuard = class {
	#scene;
	#minMs;
	#held;
	#armed = false;
	#timer = null;
	constructor(scene, minMs = 500, held = anyPadButtonHeld) {
		this.#scene = scene;
		this.#minMs = minMs;
		this.#held = held;
		this.restart();
	}
	get armed() {
		return this.#armed;
	}
	/** Disarms and waits again (a new step or panel just appeared). */
	restart() {
		this.#armed = false;
		this.#timer?.remove(false);
		let waited = 0;
		this.#timer = this.#scene.time.addEvent({
			delay: POLL_MS,
			loop: true,
			callback: () => {
				waited += POLL_MS;
				if (waited < this.#minMs || this.#held()) return;
				this.#armed = true;
				this.#timer?.remove(false);
				this.#timer = null;
			}
		});
	}
};
export { anyPadButtonHeld as n, PressGuard as t };
