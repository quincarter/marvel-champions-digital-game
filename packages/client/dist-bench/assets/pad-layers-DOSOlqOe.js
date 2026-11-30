import { i as t } from "./translate-7QrPtBxA.js";
import { s as padGlyphSpec } from "./input-glyph-model-Bok7nXPn.js";
import { i as abilitySlotOf, n as LAYER_TRIGGER_INDEX, t as LAYER_BUTTONS } from "./pad-layer-bindings-CBUsQovO.js";
// src/view/pad-layers.ts
/**
* The LT and RT hold layers (`docs/controller-support.md` decision 9): hold a trigger and the face buttons and
* bumpers change meaning.
*
*  - Hold LT: A Attack, X Thwart, Y Recover, B Change form, LB Undo, RB End turn.
*  - Hold RT: A / X / Y / B are the first four abilities usable right now on your cards in play, in table order;
*    LB / RB page when there are more.
*
* Positions are the standard layout's (Xbox letters: 0 bottom, 1 right, 2 left, 3 top); PlayStation and Switch use the
* same positions. A press arrives as a standard-layout index after the Nintendo swap (`view/pad-family.ts#physicalIndexOf`),
* so `layerActionOf` takes that meaning index and `layerSheet` draws the glyph of the button that carries it.
*
* Pure data: the Board decides what is available and calls `layerSheet` to draw the sheet by the action bar.
*/
var actionLabels = () => ({
	attack: t("controls.layer.attack"),
	thwart: t("controls.layer.thwart"),
	recover: t("controls.layer.recover"),
	changeForm: t("controls.layer.changeForm"),
	undo: t("controls.layer.undo"),
	endTurn: t("controls.layer.endTurn"),
	ability1: t("controls.layer.ability1"),
	ability2: t("controls.layer.ability2"),
	ability3: t("controls.layer.ability3"),
	ability4: t("controls.layer.ability4"),
	pagePrevious: t("controls.layer.pagePrevious"),
	pageNext: t("controls.layer.pageNext")
});
/** The ability names on `page`, padded with nothing: fewer than four on the last page. */
function abilityPageOf(abilities, page) {
	return abilities.slice(page * 4, (page + 1) * 4);
}
/** The number of pages of abilities (at least one). */
function abilityPageCount(abilities) {
	return Math.max(1, Math.ceil(abilities.length / 4));
}
function layerSheet(layer, family, swap, availability = {}) {
	const labels = actionLabels();
	const abilities = availability.abilities ?? [];
	const page = Math.min(Math.max(0, availability.abilityPage ?? 0), abilityPageCount(abilities) - 1);
	const rows = LAYER_BUTTONS[layer].map(([index, action]) => {
		const glyph = padGlyphSpec(index, family, swap);
		if (layer === "lt") return {
			action,
			glyph,
			label: labels[action],
			enabled: availability.enabled?.[action] ?? true
		};
		const slot = abilitySlotOf(action);
		if (slot !== null) {
			const name = abilityPageOf(abilities, page)[slot];
			return {
				action,
				glyph,
				label: name ?? (availability.abilities === void 0 ? labels[action] : t("controls.layer.none", { label: labels[action] })),
				enabled: availability.abilities === void 0 ? true : name !== void 0
			};
		}
		const more = action === "pageNext" ? (page + 1) * 4 < abilities.length : page > 0;
		return {
			action,
			glyph,
			label: labels[action],
			enabled: availability.abilities === void 0 ? true : more
		};
	});
	return {
		layer,
		trigger: padGlyphSpec(LAYER_TRIGGER_INDEX[layer], family, false),
		rows
	};
}
export { abilityPageOf as n, layerSheet as r, abilityPageCount as t };
