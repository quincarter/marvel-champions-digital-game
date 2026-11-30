// src/dom/hint-glyph.ts
function hintGlyphOf(glyph) {
	if (!glyph) return null;
	return {
		specs: glyph.specs,
		height: glyph.height,
		ground: glyph.ground,
		expanded: glyph.openness > 0,
		still: glyph.still ?? false
	};
}
export { hintGlyphOf as t };
