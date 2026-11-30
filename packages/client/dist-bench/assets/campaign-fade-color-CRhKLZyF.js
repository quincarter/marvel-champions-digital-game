import { b as surface } from "./tokens-73oS1jOt.js";
// src/view/campaign-fade-color.ts
/**
* The colour a campaign page's side pane fades into (`Settings.campaignFadeColor`, issue #609): the plain ground with
* the faded art off, and the colour the box art blends into with it on. Plain data plus the contrast arithmetic that
* keeps each colour dark enough for the pane's pale text.
*/
/** Each colour's name on the Fade color row, as a catalog key (`t` reads it in the current language). */
var CAMPAIGN_FADE_COLOR_KEYS = {
	grey: "settings.fadeColor.grey",
	blue: "settings.fadeColor.blue",
	red: "settings.fadeColor.red",
	purple: "settings.fadeColor.purple",
	green: "settings.fadeColor.green"
};
/** Each ground, dark enough for `PANE_TEXT_COLOR` at AA contrast through the art and the veil (see the test). */
var CAMPAIGN_FADE_COLOR_FILLS = {
	grey: 3882306,
	blue: 2050690,
	red: 9048614,
	purple: 5123942,
	green: 1792570
};
surface.inkOnHue.hex;
/** The box art's opacity across a whole page, directly under ink text (see the test). */
var PAGE_ART_ALPHA = .12;
surface.paperOnInk.hex;
/** The pane's ground for a stored value (an unknown one reads as the default, grey). */
function campaignFadeFillOf(color) {
	return CAMPAIGN_FADE_COLOR_FILLS[color] ?? CAMPAIGN_FADE_COLOR_FILLS.grey;
}
export { PAGE_ART_ALPHA as n, campaignFadeFillOf as r, CAMPAIGN_FADE_COLOR_KEYS as t };
