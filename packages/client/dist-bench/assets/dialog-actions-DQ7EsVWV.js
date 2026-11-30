import { J as b, K as A } from "./dom-ring-DIjOu6gq.js";
// src/dom/dialog-actions.ts
/**
* The key of an `mc-activate` the dialog owns, stopping the event; null (untouched) otherwise. A name in the allowlist is not
* ownership (a nested popup can have a button called `cancel` too), so the event must also have been raised by an enabled
* `mc-popup-button` drawn in the same render root as the listening element, inside the listening dialog and no nearer
* `mc-dialog` (so a nested dialog's buttons, even in the same root and with the same key, are the nested one's), whose
* button carries that key.
*/
function ownedDialogKey(event, owned) {
	const key = event.detail?.key;
	if (typeof key !== "string" || !owned.includes(key)) return null;
	const origin = event.composedPath()[0];
	const listener = event.currentTarget;
	if (!origin || origin.localName !== "mc-popup-button" || !listener) return null;
	if (origin.getRootNode() !== listener.getRootNode()) return null;
	if (event.composedPath().find((node) => node instanceof Element && node.localName === "mc-dialog") !== listener) return null;
	if (origin.button?.key !== key || origin.button.disabled !== void 0) return null;
	event.stopPropagation();
	return key;
}
/**
* Whether an `mc-dialog-dismiss` (scrim tap, swipe) is the listening dialog's own, stopping it when it is. The event bubbles
* and is composed, so a nested dialog's dismiss with no handler of its own reaches its parent: the dialog owns a dismissal
* only when it is the nearest `mc-dialog` on the event's path. A nested one's is left alone and unstopped.
*/
function ownedDialogDismiss(event) {
	const nearest = event.composedPath().find((node) => node instanceof Element && node.localName === "mc-dialog");
	if (!nearest || nearest !== event.currentTarget) return false;
	event.stopPropagation();
	return true;
}
/** Every button key a list of dialog buttons carries (the dialog's allowlist for `ownedDialogKey`). */
var dialogKeys = (buttons) => buttons.filter((button) => !!button).map((button) => button.key);
/** One dialog button with its key or pad glyph, optionally in a named slot of the dialog. */
function dialogButton(button, glyphs, options = {}) {
	if (!button) return A;
	return b`<mc-popup-button
    slot=${options.slot ?? A}
    class=${options.className ?? A}
    .button=${button}
    .glyph=${glyphs?.[button.key] ?? null}
  ></mc-popup-button>`;
}
export { ownedDialogKey as i, dialogKeys as n, ownedDialogDismiss as r, dialogButton as t };
