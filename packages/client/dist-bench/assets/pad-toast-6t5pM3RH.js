import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { i as setToasts } from "./toast-state-C_KDgVKn.js";
import { a as padToastRect, i as padToastFrameAt } from "./pad-toast-FOj4DlUc.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/scenes/pad-toast.ts
/**
* The "Controller connected" / "Controller disconnected" toast (`docs/controller-support.md`, On-screen hints): an
* ink panel with a paper border, a controller outline, one line of what happened and, on a connect, a Controls
* button. It takes no focus and no pad input: only its own button (a pointer press) opens Controls. The scene runs
* only while a toast shows and stops itself after; `scenes/pad-toast-watch.ts` starts it. It draws nothing: it times
* the toast and publishes it (`ui/toast-state.ts`) for `mc-toast` in the chrome layer.
*/
var SOURCE = "pad-toast";
var PadToastScene = class extends __webpack_exports__default.Scene {
	#message = null;
	#startedAt = 0;
	constructor() {
		super(SCENES.padToast);
	}
	init(data) {
		this.#message = data.message;
	}
	create() {
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => setToasts(SOURCE, []));
		this.#startedAt = this.time.now;
		this.#publish(0, 0);
	}
	update(time) {
		const message = this.#message;
		if (!message) return;
		const frame = padToastFrameAt(time - this.#startedAt, message.holdMs, appSession().settings.reducedMotion);
		if (frame.done) {
			this.scene.stop();
			return;
		}
		this.#publish(frame.alpha, -frame.lift);
	}
	debugState() {
		return {
			message: this.#message,
			hasButton: this.#message?.controlsButton === true
		};
	}
	#openControls() {
		if (!this.#message?.controlsButton) return;
		this.scene.stop();
		if (!this.scene.isActive(SCENES.controls)) this.scene.launch(SCENES.settings, { openControls: true });
	}
	#publish(alpha, dy) {
		const message = this.#message;
		if (!message) return;
		const { width, height } = this.scale.gameSize;
		const box = padToastRect(width, height, message.controlsButton);
		const toast = {
			key: SOURCE,
			variant: "pad",
			box,
			alpha,
			dx: 0,
			dy,
			heading: message.heading,
			detail: message.detail ?? null,
			off: message.kind === "disconnected",
			button: message.controlsButton ? {
				label: "Controls",
				stacked: box.height > 64
			} : null
		};
		setToasts(SOURCE, [toast], (_key, action) => {
			if (action === "controls") this.#openControls();
		});
	}
};
export { PadToastScene };
