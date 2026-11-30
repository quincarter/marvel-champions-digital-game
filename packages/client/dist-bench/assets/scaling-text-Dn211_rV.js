import { i as t } from "./translate-7QrPtBxA.js";
// src/view/scaling-text.ts
/** In English unless a translated screen asks for its language (issue #390). */
function formatScaling(value, lang = "en") {
	if (value.perPlayer === 0) return `${value.base}`;
	if (value.base === 0) return t("scaling.perPlayer", { count: value.perPlayer }, lang);
	return t("scaling.basePlusPerPlayer", {
		base: value.base,
		count: value.perPlayer
	}, lang);
}
export { formatScaling as t };
