import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { n as backfillProgress, r as onBackfillProgress } from "./stats-backfill-D457pxsp.js";
import { i as setToasts } from "./toast-state-C_KDgVKn.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/view/backfill-toast.ts
/** How long the "up to date" line stays before the toast closes itself. */
var BACKFILL_DONE_HOLD_MS = 3500;
/** Whether the toast has anything to say: not for a run a game stopped, nor one that added nothing. */
function backfillToastShows(progress) {
	return progress.running || !progress.stopped && progress.written > 0;
}
function backfillToastTextOf(progress) {
	const fraction = progress.total > 0 ? progress.done / progress.total : 1;
	const percent = Math.round(fraction * 100);
	if (!progress.running) return {
		title: "Your stats are up to date",
		count: `${progress.written} older game${progress.written === 1 ? "" : "s"} added`,
		fraction: 1,
		note: "Open Your stats to see them."
	};
	return {
		title: "Building your stats",
		count: `${progress.done} of ${progress.total} older games · ${percent}%`,
		fraction,
		note: "You can close this: it keeps going in the background."
	};
}
function backfillToastRect(width, height) {
	const phone = width < 600;
	const margin = phone ? 8 : 24;
	const w = Math.min(420, width - 2 * margin);
	const h = phone ? 100 : 92;
	const bottom = phone ? 52 : 100;
	return {
		x: phone ? Math.round((width - w) / 2) : margin,
		y: Math.max(0, height - bottom - h),
		width: w,
		height: h
	};
}
// src/scenes/backfill-toast.ts
/**
* The "Building your stats" toast (#529): while older games have their card numbers filled in
* (`progression/stats-backfill.ts`), a small ink panel at the bottom centre says how far it has got (12 of 40, 30%,
* with a bar), that it can be closed and keeps going in the background, and, when it is done, that Your stats is up to
* date. Its ✕ closes it for the rest of the run; a press elsewhere on the panel does nothing, and one beside it lands
* on the screen underneath. The scene runs only while it shows; `main.ts` starts it when a run begins. It draws
* nothing: it publishes the toast (`ui/toast-state.ts`) for `mc-toast` in the chrome layer.
*/
var SOURCE = "backfill-toast";
/** Closed by the player: not shown again until the next launch's run. */
var dismissed = false;
var backfillToastDismissed = () => dismissed;
var BackfillToastScene = class extends __webpack_exports__default.Scene {
	#off = null;
	constructor() {
		super(SCENES.backfillToast);
	}
	create() {
		this.#off = onBackfillProgress((progress) => {
			if (!backfillToastShows(progress)) {
				this.scene.stop();
				return;
			}
			this.#publish();
			if (!progress.running) this.time.delayedCall(BACKFILL_DONE_HOLD_MS, () => this.scene.stop());
		});
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#off?.();
			this.#off = null;
			setToasts(SOURCE, []);
		});
		this.#publish();
	}
	/** A resize moves the panel: it is placed again each frame (an unchanged toast costs nothing). */
	update() {
		this.#publish();
	}
	/** The ✕, and X on the Title (the Title's route hands it here while the toast shows). */
	dismiss() {
		dismissed = true;
		this.scene.stop();
	}
	#publish() {
		const { width, height } = this.scale.gameSize;
		const text = backfillToastTextOf(backfillProgress());
		const toast = {
			key: SOURCE,
			variant: "backfill",
			box: backfillToastRect(width, height),
			alpha: 1,
			dx: 0,
			dy: 0,
			shield: true,
			title: text.title,
			count: text.count,
			fraction: text.fraction,
			note: text.note,
			closeName: t("trophies.close")
		};
		setToasts(SOURCE, [toast], (_key, action) => {
			if (action === "dismiss") this.dismiss();
		});
	}
};
export { BackfillToastScene, backfillToastDismissed };
