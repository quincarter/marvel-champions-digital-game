import { n as aspectGuideOf } from "./aspects-r_ZbQDO6.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { t as aspectName } from "./aspect-stamp-CfxuPBrd.js";
// src/view/aspect-tip-model.ts
/**
* The tip content for one aspect's chip/tile, or `null` when that aspect has no guide yet ('Pool, §3.7 —
* `aspectGuideOf` only covers the playable aspects plus Basic). Callers should draw no info affordance at
* all in that case, rather than an affordance that opens nothing.
*/
function aspectTipContentOf(aspect) {
	const guide = aspectGuideOf(aspect);
	if (!guide) return null;
	const linkAvailable = guide.aspect !== "basic";
	return {
		aspect,
		title: aspectName(aspect),
		tagline: t(`aspectTip.${aspect}.tagline`),
		tipLine: t(`aspectTip.${aspect}.tip`),
		linkLabel: t("aspectTip.link"),
		linkAvailable,
		linkReason: linkAvailable ? null : t("aspectTip.soon")
	};
}
export { aspectTipContentOf as t };
