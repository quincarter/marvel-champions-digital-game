import { i as t } from "./translate-7QrPtBxA.js";
import { t as confirmOf } from "./unlocks-model-OJujmMci.js";
import { y as unlockByHand } from "./unlocks-CShbzcl5.js";
import { f as setUnlockPrefs, p as unlocks } from "./progression-CQTdvYyC.js";
import { t as ConfirmScene } from "./confirm-scene-CdiCFyz6.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/scenes/unlock-confirm.ts
/**
* "Unlock this by hand?": the one confirm every screen asks before spending champion points
* (`progression/unlocks.ts`). Settings ▸ Unlocks, Scenario select, Seats and the Saga shelf all launch it over
* themselves, so the wording (cost, no refunds, how to earn it free, from `view/unlocks-model.ts`'s `confirmOf`)
* and the charge itself are the same wherever a player unlocks something.
*
* The box is `mc-confirm-prompt` (`@mc/ui`) mounted by `ConfirmScene`, which switches off pointer input on the
* screen that launched it while it's up: those screens' shelves and lists take taps through scene-level pointer events,
* which a blocker zone here can't stop. Confirming saves the new preferences, then calls `onUnlocked` so the caller can
* redraw (and, in Seats, seat the hero just unlocked).
*/
var UnlockConfirmOverlay = class extends ConfirmScene {
	#data;
	constructor() {
		super(SCENES.unlockConfirm);
	}
	create(data) {
		this.#data = data;
		this.begin(data.from);
	}
	content() {
		const confirm = confirmOf(unlocks(), this.#data.target);
		return {
			heading: confirm.title,
			body: confirm.body,
			cancelLabel: t("unlock.keepPlaying"),
			confirmLabel: confirm.affordable ? confirm.confirmLabel : null
		};
	}
	answer(confirmed) {
		const { target, onUnlocked } = this.#data;
		const paid = confirmed && unlocks().canAfford(target);
		if (paid) setUnlockPrefs(unlockByHand(unlocks(), target));
		this.close(() => {
			if (paid) onUnlocked?.();
		});
	}
};
/** Asks before spending points on `target`, over `scene`, and calls `onUnlocked` once it's been paid for. */
function askToUnlock(scene, target, onUnlocked) {
	if (scene.scene.isActive(SCENES.unlockConfirm)) return;
	scene.scene.launch(SCENES.unlockConfirm, {
		target,
		from: scene.scene.key,
		...onUnlocked ? { onUnlocked } : {}
	});
}
/**
* Unlocks `target` from wherever the player found it locked: straight away when it costs nothing (already paid
* for once), otherwise through the confirm.
*/
function unlockOrAsk(scene, target, onUnlocked) {
	const current = unlocks();
	if (current.chargesFor(target).length === 0) {
		setUnlockPrefs(unlockByHand(current, target));
		onUnlocked();
		return;
	}
	askToUnlock(scene, target, onUnlocked);
}
/** The points `target` would cost right now, for a button's label. */
var unlockCostOf = (target) => unlocks().chargesFor(target).reduce((sum, charge) => sum + charge.points, 0);
export { unlockOrAsk as i, askToUnlock as n, unlockCostOf as r, UnlockConfirmOverlay as t };
