import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { t as OverlayScene } from "./overlay-scene-B39esnhS.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { t as ConfirmScene } from "./confirm-scene-CdiCFyz6.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/scenes/end-turn-confirm.ts
/**
* "End your turn? You can still: …" — launched over the Board whenever `BoardController.dispatchExample("endTurn")`
* finds something meaningful still open and Settings ▸ "Confirm before ending turn" is on
* (`view/end-turn-confirm.ts`'s own doc comment covers what counts). The box is `mc-confirm-prompt` (`@mc/ui`) mounted by
* `ConfirmScene` (`scenes/overlay/confirm-scene.ts`), which also keeps the input-blocking of the scene underneath.
*/
/**
* True when the confirm is playing its exit: the ask is run again once it has stopped, instead of being refused as
* "already up" (a second ask in the 120 ms of an answer).
*/
function afterExit(scene, ask) {
	if (!scene.scene.isActive(SCENES.endTurnConfirm) || !OverlayScene.isLeaving(SCENES.endTurnConfirm)) return false;
	scene.scene.get(SCENES.endTurnConfirm).events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => scene.time.delayedCall(0, ask));
	return true;
}
var EndTurnConfirmOverlay = class extends ConfirmScene {
	#data;
	startConfirms = true;
	confirmGlyph = true;
	constructor() {
		super(SCENES.endTurnConfirm);
	}
	create(data) {
		this.#data = data;
		this.begin(data.from);
	}
	content() {
		const data = this.#data;
		return {
			heading: data.title ?? t("confirm.title"),
			body: data.sentence,
			cancelLabel: data.cancelLabel ?? t("confirm.keepPlaying"),
			confirmLabel: data.confirmLabel ?? t("confirm.endTurn")
		};
	}
	answer(confirmed) {
		const { onConfirm, onCancel } = this.#data;
		this.close(() => {
			if (confirmed) onConfirm();
			else onCancel?.();
		});
	}
	afterDraw() {
		window.__mcEndTurnConfirmDebug = {
			endRect: () => this.rectOfStop("ok"),
			keepRect: () => this.rectOfStop("cancel")
		};
	}
};
/**
* Warns that stepping outside the rules (an Undo past a reveal, a Manual adjust; issue #791) means this game will no
* longer count toward stats or achievements, and calls `onConfirm` only if the player acknowledges it. The same box as
* the End turn confirm, with its own words.
*/
function askToAdjustGame(scene, sentence, confirmLabel, onConfirm, onCancel) {
	if (afterExit(scene, () => askToAdjustGame(scene, sentence, confirmLabel, onConfirm, onCancel))) return;
	if (scene.scene.isActive(SCENES.endTurnConfirm)) {
		onCancel();
		return;
	}
	scene.scene.launch(SCENES.endTurnConfirm, {
		sentence: `${sentence}

${t("confirm.wontCountWarning")}`,
		title: t("confirm.wontCountTitle"),
		cancelLabel: t("confirm.cancel"),
		confirmLabel,
		from: scene.scene.key,
		onConfirm,
		onCancel
	});
}
/**
* A yes/no box with its own title and words over `scene` (a settings change that turns on a way out of the rules,
* `cheatUnlockWarningOf`), calling `onConfirm` only if the player says yes. Cancel and Escape change nothing.
*/
function askToConfirm(scene, title, sentence, confirmLabel, onConfirm) {
	if (afterExit(scene, () => askToConfirm(scene, title, sentence, confirmLabel, onConfirm))) return;
	if (scene.scene.isActive(SCENES.endTurnConfirm)) return;
	scene.scene.launch(SCENES.endTurnConfirm, {
		sentence,
		title,
		cancelLabel: t("confirm.cancel"),
		confirmLabel,
		from: scene.scene.key,
		onConfirm
	});
}
/** Asks "End your turn?" over `scene`, and calls `onConfirm` only if the player says End turn. */
function askToEndTurn(scene, sentence, onConfirm, title) {
	if (afterExit(scene, () => askToEndTurn(scene, sentence, onConfirm, title))) return;
	if (scene.scene.isActive(SCENES.endTurnConfirm)) return;
	scene.scene.launch(SCENES.endTurnConfirm, {
		sentence,
		...title ? { title } : {},
		from: scene.scene.key,
		onConfirm
	});
}
export { askToEndTurn as i, askToAdjustGame as n, askToConfirm as r, EndTurnConfirmOverlay as t };
