import { d as defaultFaceFor } from "./art-source-BkYxbMUr.js";
// src/view/civil-war-builder-art.ts
var LANDSCAPE_TYPES = /* @__PURE__ */ new Set([
	"villain",
	"main_scheme",
	"side_scheme"
]);
/** A Civil War leader is a villain-type card printed portrait, like a hero; every other villain is landscape. */
var isLandscapeCard = (card) => LANDSCAPE_TYPES.has(card.type) && !(card.type === "villain" && card.printedType === "leader");
function faceRefOf(card, face = defaultFaceFor(card), name = card.name) {
	return {
		cardId: card.id,
		face,
		landscape: isLandscapeCard(card),
		name
	};
}
/** Card types a modular set is made of, most recognizable first. */
var TYPE_RANK = {
	minion: 0,
	side_scheme: 1,
	attachment: 2,
	treachery: 3,
	environment: 4,
	obligation: 5
};
var TYPE_WORD = {
	minion: "Minion",
	side_scheme: "Side scheme",
	attachment: "Attachment",
	treachery: "Treachery",
	environment: "Environment",
	obligation: "Obligation",
	ally: "Ally"
};
var typeWordOf = (card) => TYPE_WORD[card.type] ?? card.type;
var indexes = /* @__PURE__ */ new WeakMap();
/**
* The sets a card belongs to: its encounter sets, and the set a scenario-specific player card is printed for. Longshot's
* one card (39071) is an ally tied to its extra modular set by `specificTo`, not an encounter card, so its set read as
* empty (no picture, "0 cards") until this counted it.
*/
function setIdsOf(card) {
	const ids = "encounterSetIds" in card ? [...card.encounterSetIds] : [];
	const specific = "specificTo" in card ? card.specificTo : void 0;
	if (specific?.kind === "scenario" && !ids.includes(specific.encounterSetId)) ids.push(specific.encounterSetId);
	return ids;
}
/** Every card of each encounter set, built once per pool (the builder asks for ~120 sets on every redraw). */
function cardsBySet(cards) {
	const cached = indexes.get(cards);
	if (cached) return cached;
	const built = /* @__PURE__ */ new Map();
	for (const card of cards.values()) for (const setId of setIdsOf(card)) {
		const list = built.get(setId) ?? [];
		list.push(card);
		built.set(setId, list);
	}
	indexes.set(cards, built);
	return built;
}
var isModularCard = (card) => card.type !== "villain" && card.type !== "main_scheme";
/** The cards a set shows, most recognizable first: by type rank, unique cards first, then by name. */
function orderedSetCards(setCards) {
	return setCards.filter(isModularCard).slice().sort((a, b) => (TYPE_RANK[a.type] ?? 9) - (TYPE_RANK[b.type] ?? 9) || Number(b.unique) - Number(a.unique) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}
/** The faces that stand for a set on its tile: up to `count`, most recognizable first. */
function setFacesOf(setCards, count = 3) {
	return orderedSetCards(setCards).slice(0, count).map((card) => faceRefOf(card));
}
/** What the "cards in this set" sheet lists: one face per distinct card with its copy count. */
function setSheetOf(setId, name, setCards) {
	const cards = orderedSetCards(setCards).map((card) => ({
		face: faceRefOf(card),
		copies: card.quantityInSet,
		type: card.type,
		typeWord: typeWordOf(card)
	}));
	return {
		setId,
		name,
		cards,
		totalCards: cards.reduce((sum, c) => sum + c.copies, 0)
	};
}
/** Which of `rects` (content space, from the top of the scroll content) are near the scrolled viewport: the ones worth loading art for. */
function rectsNearViewport(rects, viewport, margin) {
	const out = [];
	rects.forEach((r, i) => {
		if (r.y + r.height >= viewport.top - margin && r.y <= viewport.top + viewport.height + margin) out.push(i);
	});
	return out;
}
export { setFacesOf as a, rectsNearViewport as i, faceRefOf as n, setSheetOf as o, isLandscapeCard as r, cardsBySet as t };
