import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { s as desktopFont } from "./lazy-text-Co7sUOnp.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/ui/desktop-type.ts
/**
* Small text a size up on desktop.
*
* The type scale (`tokens.ts`) and the sizes set straight on labels were tuned on phone, where a 9–11px label sits
* close to the eye. On a desktop monitor at arm's length those same sizes read as too small, on every screen. Rather
* than fork every size by form factor, this bumps them in one place: the CSS font string Phaser's `TextStyle` builds
* (`_font`), which every text path goes through (a `textStyle()` object, `setFontSize`, an inline `fontSize`).
*
* The size the code asks for stays what `style.fontSize` reports; only what's drawn and measured grows, so layout
* that measures a label (`fitText`, `setWordWrapWidth`, a row sized to its text) sees the real, larger size.
* Phone, phone-landscape and tablet are untouched. The bump is decided when a label's font is set, and every screen
* redraws on resize, so crossing the desktop breakpoint takes effect on that screen's next draw.
*/
var desktop = false;
/**
* Screens that keep the original sizes on desktop. Decks & Collection and the deck builder pack a card grid, a deck
* list and a stats rail side by side; their small type was laid out to that density and reads fine there, while a
* size up only crowds captions out of their cells.
*/
var ORIGINAL_SIZE_SCENES = /* @__PURE__ */ new Set([SCENES.decks, SCENES.deckBuilder]);
/** Whether the viewport is desktop-sized (`formFactorFor(...) === "desktop"`). Set on boot and on every resize. */
function setDesktopType(value) {
	desktop = value;
}
/** Whether small text is drawn a size up right now, for a layout that has to leave room for it. */
var isDesktopType = () => desktop;
var installed = false;
/**
* Routes every `TextStyle`'s font string through `desktopFont`. An accessor on the prototype, so Phaser's own
* `this._font = …` assignments (`setStyle`, `update`, `setFont`) land in the setter. Call once, before the game is
* created.
*/
function installDesktopType() {
	if (installed) return;
	installed = true;
	Object.defineProperty(__webpack_exports__default.GameObjects.TextStyle.prototype, "_font", {
		configurable: true,
		get() {
			return this.mcFont ?? "";
		},
		set(value) {
			const sceneKey = this.parent?.scene?.sys.settings.key;
			this.mcFont = desktopFont(value, desktop && !(sceneKey !== void 0 && ORIGINAL_SIZE_SCENES.has(sceneKey)));
		}
	});
}
export { isDesktopType as n, setDesktopType as r, installDesktopType as t };
