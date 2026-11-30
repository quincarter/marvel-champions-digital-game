// src/view/theme-button.ts
/** The theme button's slot: square, at the language button's height, just left of it. */
function themeSlotBeside(language, gap = 8) {
	const width = language.height;
	return {
		x: language.x - gap - width,
		y: language.y,
		width,
		height: language.height
	};
}
/**
* Where it floats on a screen with no chrome cluster: centred at the top. On a phone, whose top bars fill their width
* with a Back button, a title and a step count, it hangs from the very top edge as a short tab, above the title's line.
*/
function floatingThemeSlot(screen) {
	if (screen.width < 600) return {
		x: Math.round(screen.width / 2 - 17),
		y: 0,
		width: 34,
		height: 20
	};
	return {
		x: Math.round(screen.width / 2 - 19),
		y: 6,
		width: 38,
		height: 30
	};
}
/** Overlays that are a whole page of their own, with their own top bar: the toggle floats on them as on a screen. */
var PAGE_OVERLAYS = /* @__PURE__ */ new Set(["RulesOverlay", "SetCardsOverlay"]);
/**
* Whether the toggle floats over `key`, the topmost running screen or overlay. Every other overlay is a popup over its
* screen, and the toggle hides under it rather than sit on the popup's scrim or its title (#514); dark mode is still a
* row in Settings.
*/
function floatsOver(key) {
	return PAGE_OVERLAYS.has(key) || !/(Overlay|Sheet)$/.test(key);
}
/** Which icon it draws: where a tap goes. */
function themeIconOf(scheme) {
	return scheme === "light" ? "moon" : "sun";
}
/** The toggle's press area: a touch target wide and at least 32px tall, even where it is drawn as a short tab. */
function themeHitRect(slot) {
	const width = Math.max(slot.width, 44);
	return {
		x: slot.x - (width - slot.width) / 2,
		y: slot.y,
		width,
		height: Math.max(slot.height, 32)
	};
}
export { themeSlotBeside as a, themeIconOf as i, floatsOver as n, themeHitRect as r, floatingThemeSlot as t };
