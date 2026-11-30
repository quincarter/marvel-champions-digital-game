import { $t as boostIconsFor, B as activeEncounterDeckId, Q as getPlayer, U as cardOf, Z as getInstance, et as hasStarIcon, ut as locateCard, z as activeEncounterDeck } from "./setup-DwgtlrGq.js";
import "./src-Bd5ah3Vu.js";
import { n as CARD_BACKS, o as artFor } from "./art-source-BkYxbMUr.js";
import { n as faceRefOf } from "./civil-war-builder-art-D7F8ERpz.js";
import { m as faceVisible } from "./names-Bs13_Idf.js";
// src/view/deck-left-model.ts
var DECK_LEFT_TAB_LABELS = {
	hero: "Your deck",
	encounter: "Encounter deck"
};
/** The tabs these settings open: the encounter's for its list, its boost line, or both. Empty: no entry point at all. */
function deckLeftTabsOf(settings) {
	return [...settings.deckCountsHero ? ["hero"] : [], ...settings.deckCountsEncounter || settings.deckBoostAverage ? ["encounter"] : []];
}
var TYPE_ORDER = [
	{
		type: "ally",
		one: "ally",
		many: "allies"
	},
	{
		type: "event",
		one: "event",
		many: "events"
	},
	{
		type: "resource",
		one: "resource",
		many: "resources"
	},
	{
		type: "support",
		one: "support",
		many: "supports"
	},
	{
		type: "upgrade",
		one: "upgrade",
		many: "upgrades"
	},
	{
		type: "player_side_scheme",
		one: "player side scheme",
		many: "player side schemes"
	},
	{
		type: "minion",
		one: "minion",
		many: "minions"
	},
	{
		type: "treachery",
		one: "treachery",
		many: "treacheries"
	},
	{
		type: "attachment",
		one: "attachment",
		many: "attachments"
	},
	{
		type: "environment",
		one: "environment",
		many: "environments"
	},
	{
		type: "side_scheme",
		one: "side scheme",
		many: "side schemes"
	},
	{
		type: "obligation",
		one: "obligation",
		many: "obligations"
	}
];
var typeRank = (type) => {
	const rank = TYPE_ORDER.findIndex((entry) => entry.type === type);
	return rank < 0 ? TYPE_ORDER.length : rank;
};
/**
* Cards of this home that no one may read and that are not in a deck: boost cards, dealt cards, a facedown Drone, and a
* player card tucked facedown (under Operation Zero Tolerance, 32098; Bastion's Machinations, 32169). An encounter card
* tucked facedown stays out: no card takes one unseen out of an encounter deck, and some come from the set-aside area,
* which were never in it (Kang's stages). A player card tucked from a hand, play or a discard pile is known already, and
* listing it only under-claims.
*/
function facedownOf(state, deps, belongs) {
	return Object.keys(state.instances).filter((id) => {
		const instance = getInstance(state, id);
		if (!instance || instance.faceup || !belongs(id)) return false;
		const zone = locateCard(state, id)?.kind;
		return (zone === "dealtEncounter" || zone === "boost" || instance.facedownAs !== null || zone === "tucked" && instance.home.kind === "player") && !faceVisible(state, id, { deps });
	});
}
/** The unseen cards of a tab: the deck first, then the facedown ones. The ids never reach a row in this order. */
function poolOf(state, deps, tab, perspectiveId) {
	if (tab === "hero") {
		const belongs = (id) => {
			const instance = getInstance(state, id);
			return instance?.ownerId === perspectiveId && instance.home.kind === "player";
		};
		return {
			deck: getPlayer(state, perspectiveId)?.deck ?? [],
			facedown: facedownOf(state, deps, belongs)
		};
	}
	const deckId = activeEncounterDeckId(state);
	const belongs = (id) => {
		const home = getInstance(state, id)?.home;
		return home?.kind === "encounterDeck" ? home.deckId === deckId : home?.kind === "activeEncounterDeck";
	};
	return {
		deck: activeEncounterDeck(state).deck,
		facedown: facedownOf(state, deps, belongs)
	};
}
var setIdsOf = (card) => card && "encounterSetIds" in card ? card.encounterSetIds : [];
/** The encounter sets whose cards are not named yet: see the file comment. */
function unnamedSetsOf(state, reveal) {
	const unnamed = new Set(reveal?.modularSetIds.filter((id) => !reveal.revealedSetIds.has(id)) ?? []);
	const villain = state.chosenVillainId;
	if (villain && state.encounterSetAside.includes(villain) && !getInstance(state, villain)?.faceup) for (const id of setIdsOf(cardOf(state, villain))) unnamed.add(id);
	return unnamed;
}
var plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
/** "Boost: 1.4 icons per card (31 icons in 22 cards), plus 3 ★". */
function boostSummaryOf(boost) {
	if (boost.cards === 0 && boost.hidden === 0) return "Boost: no cards left";
	const stars = boost.stars > 0 ? `, plus ${boost.stars} ★` : "";
	const hidden = boost.hidden > 0 ? ` · ${plural(boost.hidden, "hidden card", "hidden cards")} not counted` : "";
	return `Boost: ${boost.average.toFixed(1)} icons per card (${plural(boost.icons, "icon", "icons")} in ${plural(boost.cards, "card", "cards")})${stars}${hidden}`;
}
var NUMERALS = [
	"",
	"I",
	"II",
	"III",
	"IV",
	"V"
];
/** The villain stages in play and still ahead, printed side first: see the file comment. */
function villainStagesOf(state) {
	return state.villains.flatMap((villain) => {
		if (villain.defeated) return [];
		const card = cardOf(state, villain.instanceId);
		if (card?.type !== "villain") return [];
		return card.sides.flatMap((side, sideIndex) => side.stages.flatMap((stage, stageIndex) => {
			if (stageIndex < villain.stageIndex || stageIndex > villain.lastStageIndex) return [];
			const label = stage.stageLabel ?? NUMERALS[stage.stageNumber] ?? String(stage.stageNumber);
			const name = `${side.name} ${label}`;
			const face = faceRefOf(card, {
				kind: "villainStage",
				sideIndex,
				stageIndex
			}, name);
			return [{
				key: `stage:${villain.instanceId}:${sideIndex}:${stageIndex}`,
				name,
				count: 1,
				face,
				art: artFor(card, face.face),
				inPlay: side.side === villain.side && stageIndex === villain.stageIndex
			}];
		}));
	});
}
/**
* The grid's cells, left to right: the villain's stages, blanks to the end of their last row so the cards start on a
* new one, then the cards.
*/
function deckLeftCellsOf(view, columns) {
	if (!view) return [];
	const stages = view.stages.length;
	const blanks = stages === 0 || view.rows.length === 0 ? 0 : (columns - stages % columns) % columns;
	return [
		...view.stages,
		...Array(blanks).fill(null),
		...view.rows
	];
}
function deckLeftViewOf(state, deps, tab, perspectiveId, shown, reveal = null) {
	const { deck, facedown } = poolOf(state, deps, tab, perspectiveId);
	const pool = [...deck, ...facedown];
	const unnamed = unnamedSetsOf(state, reveal);
	const counts = /* @__PURE__ */ new Map();
	const named = [];
	let hidden = 0;
	for (const id of pool) {
		const card = cardOf(state, id);
		if (!card) continue;
		if (setIdsOf(card).some((setId) => unnamed.has(setId))) {
			hidden += 1;
			continue;
		}
		named.push(id);
		const entry = counts.get(card.id);
		if (entry) entry.count += 1;
		else counts.set(card.id, {
			card,
			count: 1
		});
	}
	const sorted = [...counts.values()].sort((a, b) => typeRank(a.card.type) - typeRank(b.card.type) || a.card.name.localeCompare(b.card.name) || a.card.id.localeCompare(b.card.id));
	const rows = !shown.list ? [] : [...sorted.map(({ card, count }) => {
		const face = faceRefOf(card);
		return {
			key: card.id,
			name: card.name,
			count,
			face,
			art: artFor(card, face.face)
		};
	}), ...hidden > 0 ? [{
		key: "hidden",
		name: "Hidden cards",
		count: hidden,
		face: null,
		art: CARD_BACKS.encounter
	}] : []];
	let boost = null;
	if (tab === "encounter" && shown.boost) {
		const icons = named.reduce((sum, id) => sum + boostIconsFor(state, deps, id), 0);
		boost = {
			icons,
			cards: named.length,
			average: named.length === 0 ? 0 : icons / named.length,
			stars: named.filter((id) => hasStarIcon(state, id)).length,
			hidden
		};
	}
	const typeCounts = TYPE_ORDER.flatMap(({ type, one, many }) => {
		const count = sorted.filter((entry) => entry.card.type === type).reduce((sum, entry) => sum + entry.count, 0);
		return count > 0 ? [plural(count, one, many)] : [];
	});
	const hiddenWord = hidden > 0 ? [plural(hidden, "hidden card", "hidden cards")] : [];
	const typeLine = [...typeCounts, ...hiddenWord].join(" · ");
	const stages = tab === "encounter" && shown.list ? villainStagesOf(state) : [];
	const summary = [
		...facedown.length > 0 ? [`${pool.length} unseen: ${deck.length} in deck, ${facedown.length} facedown`] : [],
		...shown.list && typeLine !== "" ? [typeLine] : [],
		...boost ? [boostSummaryOf(boost)] : [],
		...stages.length > 0 ? [`Villain stages: ${stages.map((stage) => stage.name).join(" · ")}`] : []
	];
	return {
		tab,
		inDeck: deck.length,
		facedown: facedown.length,
		rows,
		stages,
		boost,
		summary
	};
}
export { deckLeftViewOf as i, deckLeftCellsOf as n, deckLeftTabsOf as r, DECK_LEFT_TAB_LABELS as t };
