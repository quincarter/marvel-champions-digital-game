import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { t as GlyphHints } from "./glyph-hints-EN0xHyr5.js";
import "./theme-Cwdm7LOU.js";
import "./tokens-73oS1jOt.js";
// src/scenes/campaign/pad-hints.ts
/**
* Glyph hints for the campaign screens (`ui/glyph-hints.ts`), so each screen asks for them in one line.
*
* The pad's Start is "forward" on a campaign screen (`FocusRoute`'s `primary`), so a screen's main Continue / Next /
* Begin button carries Start on a pad (`forwardHint`). A page-skipping control (the comic's
* SKIP) carries the pause chord (`skipHint`): Start on a pad, Esc on a keyboard, both of which leave it. Touch shows
* nothing: `GlyphHints` draws only while a pad or keyboard is the input in use.
*/
/** One `GlyphHints` for the scene, disposed when it shuts down. Call `reset()` at the top of every redraw. */
function createHints(scene, obstacles) {
	const hints = new GlyphHints(scene, obstacles);
	scene.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => hints.dispose());
	return hints;
}
/**
* A beside the button that A (or Enter) presses on a screen where Start does something else (skips the whole
* sequence): the comic's NEXT, the reveal button.
*/
function advanceHint(hints, button, ground) {
	hints?.button(button, ["activate"], ground);
}
/** The pause chord (Start, Esc) beside a control that Start / Esc leaves through. */
function skipHint(hints, button, ground) {
	hints?.button(button, ["pause"], ground);
}
export { createHints as n, skipHint as r, advanceHint as t };
