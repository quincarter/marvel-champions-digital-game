import "./session-DZB5jeGQ.js";
import { i as t } from "./translate-7QrPtBxA.js";
// src/view/power-saving-notice.ts
/**
* The words the game shows when it notices power saving mode (`platform/power-saving.ts`): the notice that drops in
* when the mode turns on or off (`scenes/power-saving-notice.ts`), the Title footer's standing line, and the extra
* sentence on the Settings rows the mode changes. Pure, so the wording is tested once.
*/
/**
* What the notice says as the mode turns on (with what the game changed, or that the player opted out) or off.
* `applied` is false when "Lighter play in power saving" is off.
*/
function powerSavingNoticeOf(on, settings, applied = on) {
	if (!on) return {
		heading: "Power saving off",
		body: "Animation, sharp text and the full frame rate are back."
	};
	if (!applied) return {
		heading: "Power saving detected",
		body: "Lighter play is off in Settings, so the game runs as usual."
	};
	return {
		heading: "Power saving detected",
		body: settings.reducedMotion ? `Reduced motion and a 30 fps cap are on while it lasts.` : `A 30 fps cap is on while it lasts.`
	};
}
/** The Title footer's line while the mode is on; null while it is off. */
function powerSavingFooterOf(on, applied = on) {
	if (!on) return null;
	return applied ? `Power saving detected · lighter effects, 30 fps` : "Power saving detected · lighter play off";
}
/** Settings' "Lighter play in power saving" toggle. `detected`: the device is in power saving mode right now. */
function powerSavingRowOf(settings, detected) {
	return {
		title: t("settings.powerSaving.title"),
		detail: t("settings.powerSaving.detail", { fps: 30 }) + (detected ? ` ${t("settings.powerSaving.detectedNow")}` : ""),
		on: settings.powerSavingAdjust
	};
}
/** The sentence a Settings row's detail gains while power saving mode is on, for the rows the mode turns down. */
function powerSavingRowNote() {
	return t("settings.powerSaving.rowNote");
}
export { powerSavingRowOf as i, powerSavingNoticeOf as n, powerSavingRowNote as r, powerSavingFooterOf as t };
