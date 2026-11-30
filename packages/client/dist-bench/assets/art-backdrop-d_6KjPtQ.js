import { a as titleArtSizeOf, i as pickTitleArtFor, t as TITLE_ART } from "./title-art-BtbCBIWf.js";
import { i as drawnDensity } from "./screen-settings-CqjeaOsQ.js";
import "./tokens-73oS1jOt.js";
import "./campaign-chrome-CWcGWpa0.js";
// src/ui/art-backdrop.ts
var chosen;
/** The session's backdrop picture (chosen on first use, so a redraw never swaps it), or null when there is none. */
function backdropArt(width, height) {
	if (chosen === void 0) chosen = pickTitleArtFor(TITLE_ART, titleArtSizeOf, {
		width,
		height
	}, drawnDensity());
	return chosen;
}
/** The session's backdrop picture as a URL, for a screen built from elements that lays it under its own wash in CSS (Play online). */
function backdropUrl(width, height) {
	return backdropArt(width, height)?.url ?? null;
}
export { backdropUrl as t };
