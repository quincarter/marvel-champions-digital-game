// src/ui/report-slot.ts
var slots = /* @__PURE__ */ new Map();
function setReportSlot(sceneKey, rect) {
	if (rect) slots.set(sceneKey, rect);
	else slots.delete(sceneKey);
}
function reportSlots() {
	return slots;
}
var shown = null;
/** Where the Report button is drawn now, or null while it is hidden: pad and keyboard focus reach it from here. */
function shownReportButton() {
	return shown;
}
function setShownReportButton(rect) {
	shown = rect;
}
// src/view/primary-activation.ts
/**
* What Enter / A presses on a screen with a primary commit button (the decision popup's Confirm, the villain phase's
* Start / Continue). The rule (owner, 2026-10-24): with nothing focused, it presses the primary when that is enabled;
* with a control focused, it presses that control. The A / Enter glyph on the primary shows only where that is true.
*/
/** The stop Enter presses: the focused one, else the primary while it is enabled, else nothing. */
function activationTarget(focus, primary, primaryEnabled) {
	if (focus !== null) return focus;
	return primary !== null && primaryEnabled ? primary : null;
}
/** Whether the primary may wear the A / Enter glyph: it is enabled and Enter would press it. */
function primaryGlyphShown(focus, primary, primaryEnabled) {
	return primary !== null && primaryEnabled && activationTarget(focus, primary, primaryEnabled) === primary;
}
export { setShownReportButton as a, setReportSlot as i, primaryGlyphShown as n, shownReportButton as o, reportSlots as r, activationTarget as t };
