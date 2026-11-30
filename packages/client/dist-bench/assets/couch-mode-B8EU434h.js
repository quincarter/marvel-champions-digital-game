import "./layout-DGbpO-ga.js";
/**
* The factor couch mode really uses on a window of `base` size (the fixed resolution when one is set): the choice,
* lowered so the game stays at least 768 wide and `PHONE_LANDSCAPE_MAX_HEIGHT` tall, and never under 1.
*/
function couchFactorFor(factor, base) {
	return Math.max(1, Math.min(factor, base.width / 768, base.height / 500));
}
/** True when `factor` is used whole on `base`, so the Couch mode row can offer it. */
function couchFactorFits(factor, base) {
	return couchFactorFor(factor, base) >= factor - 1e-9;
}
/**
* The size the game lays out at under couch mode: `base` divided by the factor. The height follows the rounded width
* and the base's aspect, so FIT fills the window with no sliver of bar.
*/
function couchSizeOf(base, factor) {
	if (factor <= 1) return base;
	const width = Math.max(1, Math.round(base.width / factor));
	return {
		width,
		height: Math.max(1, Math.round(width * base.height / base.width))
	};
}
export { couchFactorFor as n, couchSizeOf as r, couchFactorFits as t };
