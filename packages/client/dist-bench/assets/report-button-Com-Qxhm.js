// src/view/report-button.ts
/** Overlays that leave the Board's top bar showing, so the button stays on it while they are up. */
var KEEPS_REPORT_SLOT = /* @__PURE__ */ new Set([
	"ChoiceOverlay",
	"InspectOverlay",
	"VillainPhaseOverlay",
	"EndTurnConfirmOverlay",
	"HoldOnOverlay",
	"MusicScene",
	"ReportButton",
	"ReportIssueOverlay",
	"MusicButton",
	"MusicPlayerOverlay",
	"LanguageButton",
	"ThemeButton",
	"LanguagePopupOverlay",
	"PowerSavingNotice",
	"SyncPrompt",
	"SyncSetupNotice",
	"AchievementToast",
	"PadToast",
	"RoomToast",
	"BackfillToast"
]);
/**
* The slot to draw the button in, or null: the topmost running scene that left a slot, provided every visible
* scene above it leaves the slot showing. `running` is bottom first, as the scene manager lists it.
*/
function reportButtonSlot(running, slots) {
	for (let index = running.length - 1; index >= 0; index -= 1) {
		const scene = running[index];
		const rect = slots.get(scene.key);
		if (rect) return {
			key: scene.key,
			rect
		};
		if (scene.visible && !KEEPS_REPORT_SLOT.has(scene.key)) return null;
	}
	return null;
}
/** The top bar's own padding below the chrome buttons in it (`scenes/board/chrome.ts` insets them 5 px). */
var BAR_PADDING = 5;
/**
* Where an overlay that keeps the slot showing has to start its own content (#514): the bottom of the top bar the
* chrome buttons stay on, or 0 while they are hidden. A sheet drawn higher has its title covered by the buttons.
*/
function chromeBarBottom(running, slots) {
	const slot = reportButtonSlot(running, slots);
	return slot ? slot.rect.y + slot.rect.height + BAR_PADDING : 0;
}
/**
* Where a sheet that cannot scroll starts in `height` px: below the bar (`barBottom`), but only as far down as still
* leaves `needed` px for it. On a short phone it keeps the old top rather than push its own controls off screen.
*/
function topClearOfBar(barBottom, height, needed) {
	return Math.min(barBottom, Math.max(0, height - needed));
}
export { reportButtonSlot as n, topClearOfBar as r, chromeBarBottom as t };
