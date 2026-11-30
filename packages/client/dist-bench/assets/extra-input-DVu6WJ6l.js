import { i as inputOwnedElsewhere, k as eventOnce, r as currentKeyboardHand, t as bindGamepad } from "./input-DMPENlYx.js";
import { a as shortcutsFor } from "./input-shortcuts-BDd0Axu9.js";
import { f as peekExpandOf, p as typingInTextField } from "./input-device-Dd1CTaHi.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/scenes/extra-input.ts
function bindExtraInput(scene, input) {
	const blocked = () => input.blocked?.() === true;
	const keys = input.keys;
	if (keys) {
		const firstDelivery = eventOnce();
		scene.input.keyboard?.on("keydown", (event) => {
			if (!firstDelivery(event)) return;
			if (event.ctrlKey || event.altKey || event.metaKey) return;
			if (blocked() || inputOwnedElsewhere(scene) || typingInTextField(event)) return;
			const action = keys[event.key.toLowerCase()];
			if (!action) return;
			event.preventDefault();
			action();
		});
	}
	const peekExpand = input.peekExpand;
	if (peekExpand) {
		const firstDelivery = eventOnce();
		scene.input.keyboard?.on("keydown", (event) => {
			if (!firstDelivery(event)) return;
			if (event.ctrlKey || event.altKey || event.metaKey || event.repeat) return;
			if (blocked() || inputOwnedElsewhere(scene) || typingInTextField(event)) return;
			const which = peekExpandOf(event, currentKeyboardHand());
			const action = which === null ? void 0 : peekExpand[which];
			if (!action) return;
			event.preventDefault();
			action();
		});
	}
	const zones = input.zones;
	if (zones) {
		const firstDelivery = eventOnce();
		scene.input.keyboard?.on("keydown", (event) => {
			if (!firstDelivery(event)) return;
			if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
			if (blocked() || inputOwnedElsewhere(scene) || typingInTextField(event)) return;
			const ids = shortcutsFor(event, currentKeyboardHand());
			const action = ids.includes("zoneUp") ? zones.previous : ids.includes("zoneDown") ? zones.next : void 0;
			if (!action) return;
			event.preventDefault();
			action();
		});
	}
	const log = input.log;
	if (log) {
		const firstDelivery = eventOnce();
		scene.input.keyboard?.on("keydown", (event) => {
			if (!firstDelivery(event)) return;
			if (event.ctrlKey || event.altKey || event.metaKey || event.repeat) return;
			if (blocked() || inputOwnedElsewhere(scene) || typingInTextField(event)) return;
			if (!shortcutsFor(event, currentKeyboardHand()).includes("log")) return;
			event.preventDefault();
			log();
		});
	}
	const intents = input.intents;
	if (intents) bindGamepad(scene, {
		blocked,
		onIntent: (intent) => intents[intent]?.()
	});
}
/**
* Menu / Start / + while a screen over the Board owns the pad (the decision popup, the villain phase): the Board is
* blocked then, so it cannot open Pause itself. Same launch as `BoardScene#openPause`, only while a game's board is up.
*/
function openPauseOverBoard(scene) {
	if (!scene.scene.isActive(SCENES.board) || scene.scene.isActive(SCENES.pause)) return;
	scene.scene.launch(SCENES.pause);
}
export { openPauseOverBoard as n, bindExtraInput as t };
