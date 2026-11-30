import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { i as setToasts } from "./toast-state-C_KDgVKn.js";
import { l as deviceText } from "./room-lobby-model-DSnFThL2.js";
import { n as roomToastRects, r as roomToasts, t as roomToastFrameAt } from "./room-toast-D1GUWzvs.js";
import { t as bindExtraInput } from "./extra-input-DVu6WJ6l.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/scenes/room-toast.ts
/**
* The room's "joined" / "left" toasts (issue #880): ink panels with a paper border that slide in at the top right (a
* phone's come down across the top, full width less the gutters) on any screen while the player is in a room, stack up
* to three, hold about four seconds and fade. Each has a close button; X on the keyboard and a press of the right
* stick on a pad dismiss the newest. The scene runs only while a toast shows and stops itself after;
* `scenes/room-notice-watch.ts` starts it and fills `roomToasts` (`view/room-toast.ts`). It draws nothing: it times
* the toasts and publishes them (`ui/toast-state.ts`) for `mc-toast` in the chrome layer.
*/
var SOURCE = "room-toast";
/** The toast's words: "quin joined", with their device on the second line. */
function roomToastWords(toast) {
	const { change } = toast;
	const name = change.name.trim() || t("room.toast.someone");
	return {
		line: t(change.kind === "joined" ? "room.toast.joined" : "room.toast.left", { name }),
		detail: deviceText(change.device)
	};
}
var RoomToastScene = class extends __webpack_exports__default.Scene {
	#alive = false;
	constructor() {
		super(SCENES.roomToast);
	}
	create() {
		this.#alive = true;
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#alive = false;
			setToasts(SOURCE, []);
		});
		bindExtraInput(this, {
			keys: { x: () => roomToasts.dismissTop() },
			intents: { expand: () => roomToasts.dismissTop() }
		});
	}
	update() {
		if (!this.#alive) return;
		const now = performance.now();
		if (roomToasts.expire(now)) return;
		const toasts = roomToasts.toasts;
		if (toasts.length === 0) {
			this.scene.stop();
			return;
		}
		const reduced = appSession().settings.reducedMotion;
		const { width } = this.scale.gameSize;
		const phone = width < 600;
		const rects = roomToastRects(width, toasts.length);
		const models = toasts.map((toast, i) => {
			const box = rects[i];
			const frame = roomToastFrameAt(now - toast.shownAt, reduced);
			const words = roomToastWords(toast);
			return {
				key: `room-toast:${toast.id}`,
				variant: "room",
				box,
				alpha: frame.alpha,
				dx: phone ? 0 : frame.slide * (box.width + 24),
				dy: phone ? -frame.slide * (box.y + 60) : 0,
				line: words.line,
				detail: words.detail,
				joined: toast.change.kind === "joined",
				closeName: t("trophies.close")
			};
		});
		setToasts(SOURCE, models, (key, action) => {
			if (action !== "dismiss") return;
			const id = toasts.find((toast) => `room-toast:${toast.id}` === key)?.id;
			if (id !== void 0) roomToasts.dismiss(id);
		});
	}
	debugState() {
		const rects = roomToastRects(this.scale.gameSize.width, roomToasts.toasts.length);
		return { toasts: roomToasts.toasts.map((toast, i) => ({
			...roomToastWords(toast),
			rect: rects[i]
		})) };
	}
};
export { RoomToastScene };
