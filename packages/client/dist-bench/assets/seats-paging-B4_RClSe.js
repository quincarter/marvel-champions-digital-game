import { h as scaledGlyphHeight } from "./glyph-placement-Coi3m9df.js";
import { p as uiSpecOf } from "./dom-ring-DIjOu6gq.js";
import { a as layerTriggerGlyph } from "./input-glyph-model-Bok7nXPn.js";
import { c as glyphSetOf } from "./input-shortcuts-BDd0Axu9.js";
// src/scenes/seats/seats-paging.ts
/** The row-paging trigger glyphs' height (px). */
var PAGE_HINT_HEIGHT = 18;
/** Whether a pad's glyphs are the ones shown (never on touch, and the keyboard has no triggers). */
var padGlyphsShown = (snapshot) => snapshot !== null && glyphSetOf(snapshot.state, snapshot.settings.inputGlyphs, snapshot.settings.glyphSource) === "pad";
function pagingGlyphsOf(snapshot) {
	if (!snapshot || !padGlyphsShown(snapshot)) return null;
	const specOf = (layer) => {
		const spec = layerTriggerGlyph(layer, snapshot.state, snapshot.settings);
		return spec ? [uiSpecOf(spec)] : null;
	};
	return {
		previous: specOf("lt"),
		next: specOf("rt"),
		height: scaledGlyphHeight(PAGE_HINT_HEIGHT, snapshot.settings.glyphSize),
		still: snapshot.settings.reducedMotion
	};
}
export { pagingGlyphsOf as n, padGlyphsShown as t };
