import { t as seatContext } from "./seat-context-C_y0C3I0.js";
import { $ as handSize, $t as boostIconsFor, Ar as shownDeckTop, At as printedHandSize, Br as stepOneThreatOf, Bt as schemesInPlay, Cr as isHeldMinion, Ct as minionsEngagedWith, E as playableOutsideHand, Fr as traitsOf, Ft as remainingHitPoints, G as characterProfile, Gn as printedFormTypes, H as areaOfCard, It as sameGameArea, Jt as villainOf, K as currentName, Kn as printedKeywordsOf, Nt as printedProfile, Or as resolveValue, Q as getPlayer, Rt as scaleIn, Ta as tuckLimitOf, U as cardOf, Ut as sharedScheme, V as activeVillain, Vt as separateDeckDefinition, Wn as keywordsOf, Wt as sharedVillain, Xn as activeAbilityRefs, Yt as villainSideShowing, Z as getInstance, Zt as villainStageOf, at as isLooseVillainCard, bt as mainSchemeValue, et as hasStarIcon, ft as looseVillainStage, gt as mainSchemeStageOf, jr as shownEncounterTop, js as otherFaceVisible, lt as isVillain, nt as identityFace, ot as isMinion, sr as controllerOf, st as isOwnedEncounterCard, tr as cardsInPlay, uo as counterRoom, ut as locateCard, vt as mainSchemeStateOf, w as playCostOf, wn as iconsOn, xr as isCaptiveAlly, xt as maxHitPoints, y as handCardResources, z as activeEncounterDeck, zt as scenarioPlayAreaOf } from "./setup-DwgtlrGq.js";
import { n as seatResultOf, t as seatResultLabel } from "./team-outcome-ZLUncJd6.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { r as selfDamageThreshold } from "./src-Bd5ah3Vu.js";
import { o as artFor } from "./art-source-BkYxbMUr.js";
import { n as gameDeps, r as gameEncounterSetName } from "./game-deps-B_0NJ16s.js";
import { n as playerDeckRunsOut, t as encounterRunsOut } from "./pile-run-out-BV1jKkKz.js";
import { n as isLeaderCard, t as foeWord, u as fullCostPhrase } from "./foe-words-1gIsln3S.js";
import { _ as isDroneRole, c as playerName, m as faceVisible, n as faceUpName } from "./names-Bs13_Idf.js";
import "./hidden-reverse-OYP4jsIK.js";
import { n as STATUS_DISABLES } from "./tokens-73oS1jOt.js";
import { i as qualifiedHeroName, n as heroFaceDisplayName } from "./hero-names-Ca-JpI-O.js";
import { t as aspectName } from "./aspect-stamp-CfxuPBrd.js";
// src/view/hp-format.ts
/**
* An ∞-hit-point villain face reads as the printed infinity symbol, never the literal word "Infinity" a bare
* `String(value)`/template literal would produce (docs/phase7-wave3.md §3.1: the Collector's back face, "flip this
* card, then set Collector's hit point dial to his printed hit points" — the front's finite dial, the back's own
* ∞). `remainingHitPoints`/`maxHitPoints` (`@mc/engine`) genuinely return `Infinity` for that face; it survives
* structured clone, so every reader of the two functions needs to know this, not only the character panel.
*
* Every formatter here is pure and total: `Infinity` in, "∞" out, everything else unchanged — used both by plain
* text (`view/*.ts`) and by widgets/scenes that also need a fill ratio for a health bar (`ui/widgets.ts`,
* `scenes/board/*.ts`).
*/
/** "12/22", or "∞" once `max` is (docs/phase7-wave3.md §3.1: `current` is always `Infinity` too, on that face — see this module's own docblock). */
function hpFraction(current, max) {
	return max === Infinity ? "∞" : `${current}/${max}`;
}
/** A bare HP number in a sentence ("with 14 hit points left") — "∞" once it is. */
function hpNumber(value) {
	return value === Infinity ? "∞" : String(value);
}
/** A health bar's fill, 0–1. An infinite pool always reads full — there is no "how much of infinity is used up". */
function hpRatio(current, max) {
	if (max === Infinity) return 1;
	return max > 0 ? Math.max(0, Math.min(1, current / max)) : 0;
}
// src/view/removal-cost-icons.ts
/** The font's letters (either case draws the same glyph). */
var ICON_GLYPH = {
	physical: "p",
	mental: "m",
	energy: "e",
	wild: "w",
	hero: "g"
};
var RESOURCE_ORDER = [
	"physical",
	"mental",
	"energy",
	"wild"
];
/** "pp" + "g" for "spend 2 physical, exhaust your identity"; null when the cost has no icon form (or no cost). */
function removalCostIcons(cost) {
	if (!cost) return null;
	for (const [field, part] of Object.entries(cost)) {
		if (part === void 0 || part === false) continue;
		if (field !== "resources" && field !== "exhaustIdentity") return null;
	}
	let icons = "";
	const resources = cost.resources;
	if (resources !== void 0) {
		if (typeof resources !== "object") return null;
		for (const key of Object.keys(resources)) if (!RESOURCE_ORDER.includes(key)) return null;
		for (const type of RESOURCE_ORDER) {
			const amount = resources[type];
			if (typeof amount === "number" && amount > 0) icons += ICON_GLYPH[type].repeat(amount);
		}
	}
	if (cost.exhaustIdentity) icons += ICON_GLYPH.hero;
	return icons === "" ? null : icons;
}
// src/view/attachment-removal-cost.ts
/**
* What removing an attachment costs (issue #767): the printed "Hero Action: [cost] → discard this card" ability on it
* (Solid-Sound Body, Vibranium Armor, Crown of the Enchantress, Haywire), read from its scripted ability's
* `AbilityCost` and worded by `fullCostPhrase`, the same words an action button uses, so the chip never invents one, and "see card"
* when a part has none (a discard narrowed by a resource icon), rather than a cost that sounds cheaper than the card. Null
* for an attachment players cannot remove that way.
*/
/** An effect that puts the ability's own card into the discard pile: `discard(self)` or `moveCards(cards(self), "discard")`. */
function discardsItself(effects) {
	return effects.some((effect) => {
		const spec = effect;
		if (spec.kind === "discardFromPlay") return spec.target?.kind === "self";
		if (spec.kind === "moveCards") return spec.to === "discard" && spec.cards?.ref?.kind === "self";
		return false;
	});
}
function removalCostOf(state, deps, id) {
	const instance = getInstance(state, id);
	if (!instance || instance.faceup === false || instance.facedownAs || cardOf(state, id)?.type !== "attachment") return null;
	for (const ref of activeAbilityRefs(state, id)) {
		const definition = deps.abilities[ref.id];
		if (!definition || definition.trigger.kind !== "action" || definition.trigger.forced) continue;
		if (!discardsItself(definition.effects)) continue;
		const cost = definition.cost;
		const free = cost === void 0 || Object.values(cost).every((part) => part === void 0);
		const trigger = definition.trigger;
		const conditional = trigger.while !== void 0 || trigger.firstPlayerOnly === true || trigger.triggerableBy !== void 0;
		const icons = conditional || free ? null : removalCostIcons(cost);
		return {
			phrase: fullCostPhrase(cost),
			free,
			heroOnly: trigger.form === "hero",
			...conditional ? { conditional: true } : {},
			...icons ? { icons } : {}
		};
	}
	return null;
}
/**
* "remove: spend 2 physical, exhaust your identity", "remove: free", or "remove: see card" when the cost has no words or
* the removal has a prerequisite (`conditional`).
*/
function removalCostText(cost) {
	if (cost.conditional) return "remove: see card";
	return `remove: ${cost.free ? "free" : cost.phrase ?? "see card"}`;
}
// src/view/counter-goal.ts
/**
* The count a card's own text waits for on a kind of counter, so the table reads "3/5 charm" against the goal instead
* of a bare "3 charm" (Hypnotic Gaze: "If there are 5 or more charm counters here, remove each charm counter from here
* and flip this card"). Read from the card's `stateCheck` abilities on the face in play, the way `break-point.ts` reads
* a damage threshold: display only, the ability still decides when anything happens.
*
* Engine ask: expose this beside `selfDamageThreshold` (a card's own counter thresholds), and this module can go.
*/
/** Counter kind to the number of them the card's own state check waits for; empty for a card that waits for none. */
function counterGoalsOf(state, id, deps) {
	const goals = {};
	const context = {
		selfInstanceId: id,
		controllerId: null,
		event: null,
		bindings: {},
		deps
	};
	for (const ref of activeAbilityRefs(state, id, deps)) {
		const trigger = deps.abilities[ref.id]?.trigger;
		if (trigger?.kind !== "stateCheck") continue;
		const when = trigger.when;
		if (when.kind === "compare" && when.op === "atLeast" && when.left.kind === "counters" && when.left.of.kind === "self") goals[when.left.counterType] = resolveValue(state, when.right, context, deps);
	}
	return goals;
}
// src/view/counter-limit.ts
/**
* The most a card may hold of a kind of counter, so the table reads "0/1 synergy" against the cap instead of a bare
* "0" ("Permanent. Max 1 [per player] synergy counters here", the four Synergy environments of Trickster Takeover; a
* full one logs `countersNotPlaced`). Read through the engine's own `counterRoom` (held plus the room left), the way
* `counter-goal.ts` reads a threshold: display only, the engine still refuses the placement.
*
* Engine ask: expose the limit itself (`counterLimitOf(state, deps, id, counterType)`) beside `counterRoom`, and this
* module can go.
*/
/** Counter kind to its cap, for the kinds the card holds or defines that a `counterLimit` rule names; else empty. */
function counterLimitsOf(state, id, deps) {
	const held = getInstance(state, id)?.counters ?? {};
	const kinds = /* @__PURE__ */ new Set([...cardOf(state, id)?.definedCounterTypes ?? [], ...Object.keys(held)]);
	const limits = {};
	for (const kind of kinds) {
		const room = counterRoom(state, deps, id, kind);
		if (Number.isFinite(room)) limits[kind] = (held[kind] ?? 0) + room;
	}
	return limits;
}
// src/view/break-point.ts
/**
* The damage at which a card in play breaks, for the "2/5" the board and Inspect show beside it: the engine's own
* `selfDamageThreshold` (an `if` in the card's text that asks whether it holds N or more damage), and, where that finds
* nothing, the same question asked of a state check: Encased in Ice (`winter` 54035) prints "when there are 3 or more
* damage on this card, deal the excess to the attached character and discard it" as a `stateCheck` whose condition is
* the count, which `selfDamageThreshold` does not read.
*
* Display only: the ability still decides when anything happens. Engine ask: `selfDamageThreshold` should read a
* `stateCheck` trigger's `when` as well, and this fallback can then go.
*/
/** The damage count a card's `stateCheck` waits for on itself, or null when none of its state checks does. */
function stateCheckDamageThreshold(state, id, deps) {
	const context = {
		selfInstanceId: id,
		controllerId: null,
		event: null,
		bindings: {},
		deps
	};
	for (const ref of activeAbilityRefs(state, id, deps)) {
		const trigger = deps.abilities[ref.id]?.trigger;
		if (trigger?.kind !== "stateCheck") continue;
		const when = trigger.when;
		if (when.kind === "damagedAtLeast" && when.of.kind === "self") return when.amount;
		if (when.kind === "compare" && when.op === "atLeast" && when.left.kind === "damage" && when.left.of.kind === "self") return resolveValue(state, when.right, context, deps);
	}
	return null;
}
/** The damage at which this card's own text acts on it, from an `if` or a state check; null when it has no such point. */
var breakPointOf = (state, id, deps) => selfDamageThreshold(state, id, deps) ?? stateCheckDamageThreshold(state, id, deps);
// src/view/keyword-label.ts
/**
* The keyword's name, or null when the data is not a keyword. A pack's ability once granted the bare string `"guard"`
* where a `KeywordInstance` belongs (#943), and reading `.name` of it threw in the middle of drawing a decision; a
* string is read as the name it spells, anything else as no keyword.
*/
function keywordNameOf(keyword) {
	if (typeof keyword === "string") return keyword === "" ? null : keyword;
	if (typeof keyword !== "object" || keyword === null) return null;
	const name = keyword.name;
	return typeof name === "string" && name !== "" ? name : null;
}
/** A keyword with the value it was printed with: "Retaliate 1", never a bare "Retaliate". */
function keywordLabel(keyword) {
	const name = keywordNameOf(keyword);
	if (name === null) return "Keyword";
	const pretty = name.replace(/([A-Z])/g, " $1");
	if (typeof keyword !== "object") return pretty;
	switch (keyword.name) {
		case "retaliate":
		case "incite":
		case "hinder":
		case "victory": return `${pretty} ${keyword.value}`;
		case "uses": return `${pretty} ${keyword.count} ${keyword.counterType}`;
		case "find": return keyword.count === void 0 ? pretty : `${pretty} ${keyword.count}`;
		case "requirement": return `${pretty} ${keyword.icon}`;
		case "teamwork": return `${pretty} ${keyword.sharedTrait}`;
		case "discount": return keyword.value === void 0 ? pretty : `${pretty} ${keyword.value}`;
		default: return pretty;
	}
}
// src/view/stat-stars.ts
var NONE = [];
function statStarsOf(state, id) {
	const instance = getInstance(state, id);
	const card = cardOf(state, id);
	if (!instance || !card || instance.facedownAs || instance.faceup === false) return NONE;
	if (card.type === "villain") return (state.villains.some((villain) => villain.instanceId === id) ? villainStageOf(state, id) : looseVillainStage(state, id))?.statStars ?? NONE;
	if (card.type === "hero_identity") {
		const player = state.players.find((candidate) => candidate.identity.instanceId === id);
		return (player ? identityFace(state, player).face.statStars : void 0) ?? NONE;
	}
	const flipSide = "flipSide" in card ? card.flipSide : void 0;
	if (instance.flipped && flipSide) return ("statStars" in flipSide ? flipSide.statStars : void 0) ?? NONE;
	return ("statStars" in card ? card.statStars : void 0) ?? NONE;
}
// src/view/per-round-threat.ts
/**
* "+N per round" on a main scheme (issue #765): the threat step one of the villain phase will place on it, read from
* the engine's own `stepOneThreatOf` (the very numbers `executePlaceThreat` places), with where it comes from for the
* hover: the stage's acceleration, acceleration tokens, and each card in play that shows acceleration icons.
*/
/** "+2", "−1": an effect can lower a stage's acceleration below 0. */
var signed = (value) => value < 0 ? `−${-value}` : `+${value}`;
var plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
/** The step-one threat of the main scheme `id`, or null for a card that gains none (a side scheme). */
function perRoundThreatOf(state, deps, id) {
	const threat = stepOneThreatOf(state, deps, id);
	if (!threat) return null;
	const sources = [];
	if (threat.printed !== 0) sources.push(`Stage ${signed(threat.printed)}`);
	const tokens = threat.tokens + threat.otherTokens;
	if (tokens > 0) sources.push(`${plural(tokens, "acceleration token", "acceleration tokens")} +${tokens}`);
	if (threat.icons > 0) {
		let named = 0;
		const area = state.gameAreas.length > 0 ? areaOfCard(state, id) : null;
		for (const card of cardsInPlay(state)) {
			if (area && !sameGameArea(area, areaOfCard(state, card))) continue;
			const count = iconsOn(state, deps, card, "acceleration");
			if (count <= 0 || named + count > threat.icons) continue;
			sources.push(`${faceUpName(state, card)} +${count}`);
			named += count;
		}
		if (named < threat.icons) sources.push(`Acceleration icons +${threat.icons - named}`);
	}
	return {
		total: threat.total,
		sources
	};
}
/** "+3 per round", the line beside a main scheme's threat. */
var perRoundLabel = (perRound) => `${signed(perRound.total)} per round`;
/** The hover's line: "+3 per round: Stage +1 · 1 acceleration token +1 · Hydra Bomb +1". */
var perRoundHoverLine = (perRound) => perRound.sources.length > 0 ? `${perRoundLabel(perRound)}: ${perRound.sources.join(" · ")}` : perRoundLabel(perRound);
// src/view/gift-count.ts
/**
* "The Gift cards you control" on the board (Hercules, docs/phase7-wave10-client.md 5.3; docs/phase7-wave10-hero-packs.md
* H3.9). The Gift Of Battle and Wisdom of Athena cost 1 less for each, Olympus generates a wild resource for each, Son
* of Zeus checks 1, 2 and 3 of them. While Appeal to Athena is in his play area the count reads 0.
*
* The number is the engine's: the count is the card's own printed value (a `ValueSpec` in the ability registry, the one
* the Gift-scaling cards share), resolved by the engine's `resolveValue` for the seat, so Appeal to Athena's "considered
* to control none" is already in it. This module only finds that value in the registry, asks, and words the answer. The
* "3 in play, counted as 0" reason compares it with the Gift upgrades the seat controls, which is a plain read of state.
*/
/** A node of an ability definition reading the Gift count: a count of upgrades with the GIFT trait, whatever wraps it. */
var isGiftCount = (node) => {
	if (typeof node !== "object" || node === null) return false;
	const value = node;
	return value.kind === "count" && value.query?.trait === "GIFT";
};
/** The outermost value that counts Gift upgrades (so a "conditional ... else count" is returned whole), or null. */
function findGiftValue(node) {
	if (typeof node !== "object" || node === null) return null;
	if (Array.isArray(node)) {
		for (const entry of node) {
			const found = findGiftValue(entry);
			if (found) return found;
		}
		return null;
	}
	const record = node;
	if (record.kind === "conditional" && (isGiftCount(record.else) || isGiftCount(record.then))) return record;
	if (isGiftCount(record)) return record;
	for (const key of Object.keys(record)) {
		const found = findGiftValue(record[key]);
		if (found) return found;
	}
	return null;
}
var specs = /* @__PURE__ */ new WeakMap();
var readers = /* @__PURE__ */ new WeakMap();
/** The registry's Gift-count value: the first ability that carries one. Null for a game with no such card. */
function giftSpec(deps) {
	if (specs.has(deps)) return specs.get(deps) ?? null;
	let found = null;
	for (const definition of Object.values(deps.abilities)) {
		found = findGiftValue(definition);
		if (found) break;
	}
	specs.set(deps, found);
	return found;
}
/** Whether one of the card's printed abilities reads the Gift count. */
function readsGiftCount(state, instanceId, deps) {
	const card = cardOf(state, instanceId);
	if (!card || !("abilities" in card)) return false;
	let cache = readers.get(deps);
	if (!cache) readers.set(deps, cache = /* @__PURE__ */ new Map());
	const key = card.id;
	const known = cache.get(key);
	if (known !== void 0) return known;
	const reads = card.abilities.some((ref) => findGiftValue(deps.abilities[ref.id]) !== null);
	cache.set(key, reads);
	return reads;
}
/** The count as the engine reads it for `playerId` now (0 under Appeal to Athena); null when the game has no Gift card. */
function giftCountOf(state, playerId, deps) {
	const spec = giftSpec(deps);
	if (!spec) return null;
	return resolveValue(state, spec, {
		selfInstanceId: null,
		controllerId: playerId,
		event: null,
		bindings: {},
		deps
	}, deps);
}
/** The Gift upgrades the seat controls, whatever the count says. */
function giftCardsControlled(state, playerId) {
	return cardsInPlay(state).filter((id) => {
		const card = cardOf(state, id);
		return card?.type === "upgrade" && controllerOf(state, id) === playerId && "traits" in card && card.traits.some((trait) => trait.toUpperCase() === "GIFT");
	}).length;
}
/** The card in the seat's play area whose text takes Gift cards out of the count (Appeal to Athena), or null. */
function countReducer(state, playerId) {
	const seat = state.players.find((entry) => entry.playerId === playerId);
	for (const id of seat?.playArea ?? []) {
		const card = cardOf(state, id);
		if (card && "text" in card && /Gift cards you control/i.test(card.text.current)) return card.name;
	}
	return null;
}
/**
* The seat's note on its identity: "Gift cards counted: 2", and when something takes them out of the count, why:
* "Gift cards counted: 0 (2 in play; Appeal to Athena counts them as none)". Null for a seat with no Gift deck.
*/
function giftSeatNote(state, playerId, deps) {
	if (!state.players.find((entry) => entry.playerId === playerId)?.separateDecks?.["Gift"]) return null;
	const counted = giftCountOf(state, playerId, deps);
	if (counted === null) return null;
	const inPlay = giftCardsControlled(state, playerId);
	if (inPlay === counted) return `Gift cards counted: ${counted}`;
	const by = countReducer(state, playerId);
	return `Gift cards counted: ${counted} (${inPlay} in play${by ? `; ${by} counts them as none` : ""})`;
}
/**
* The line on a card that reads the count, where it can be understood: "Costs 1 less per Gift card: 2 counted" is the
* hand's price chip's reason; here it is the plain count, "Counts Gift cards you control: 2". Null for any other card.
*/
function giftReaderNote(state, instanceId, playerId, deps) {
	if (!readsGiftCount(state, instanceId, deps)) return null;
	const counted = giftCountOf(state, playerId, deps);
	return counted === null ? null : `Counts Gift cards you control: ${counted}`;
}
/** The hand card's chip for a count note: "Counts Gift cards you control: 2" reads "Gift cards: 2" in the space a chip has. */
function countChipText(note) {
	return note.replace(/^Counts /, "").replace(/ you control/, "");
}
// src/view/scenario-area-limit.ts
/**
* How many cards a scenario area may hold before the scheme's own text acts, so the table reads "3/5" against the
* goal instead of a bare count (The Grand Collection 1B: "If there are at least 5[per_hero] cards in The Collection,
* the players lose the game"). Read from the main schemes' `stateCheck` abilities on the face in play, the way
* `counter-goal.ts` reads a counter goal: display only, the ability still decides when anything happens.
*/
/** Area name to the count the schemes' own state checks wait for; empty when none reads a scenario area. */
function scenarioAreaLimitsOf(state, schemeIds, deps) {
	const limits = {};
	for (const id of schemeIds) {
		if (!state.instances[id]) continue;
		const context = {
			selfInstanceId: id,
			controllerId: null,
			event: null,
			bindings: {},
			deps
		};
		for (const ref of activeAbilityRefs(state, id, deps)) {
			const trigger = deps.abilities[ref.id]?.trigger;
			if (trigger?.kind !== "stateCheck") continue;
			const when = trigger.when;
			if (when.kind !== "compare" || when.op !== "atLeast" || when.left.kind !== "scenarioAreaCount") continue;
			if (when.left.filter) continue;
			const limit = resolveValue(state, when.right, context, deps);
			const known = limits[when.left.name];
			limits[when.left.name] = known === void 0 ? limit : Math.min(known, limit);
		}
	}
	return limits;
}
// src/view/threat-goal.ts
/**
* The threat a non-scheme card's own text waits for, so the table reads "3/4 threat" against the line instead of
* nothing (Alert Level, `aos` 50090a/b: "If there is at least 4[per_hero] threat here, remove all threat from here and
* flip this card" on its Low side, "...the players lose the game" on its High side; issue 182). Read from the card's
* `stateCheck` abilities on the face in play, the way `counter-goal.ts` reads a counter goal: display only, the
* ability still decides when anything happens.
*
* Engine ask: expose a card's own threat thresholds beside `selfDamageThreshold`, and this module can go.
*/
/** The first threat state check on the face in play of `id`, or null for a card that waits for none. */
function threatGoalOf(state, id, deps) {
	const context = {
		selfInstanceId: id,
		controllerId: null,
		event: null,
		bindings: {},
		deps
	};
	for (const ref of activeAbilityRefs(state, id, deps)) {
		const ability = deps.abilities[ref.id];
		if (!ability) continue;
		const trigger = ability.trigger;
		if (trigger?.kind !== "stateCheck") continue;
		const when = trigger.when;
		if (when.kind === "compare" && when.op === "atLeast" && when.left.kind === "threat" && when.left.of.kind === "self") return {
			goal: resolveValue(state, when.right, context, deps),
			outcome: outcomeOf(ability.effects)
		};
	}
	return null;
}
/** A loss anywhere in the effects (nested branches included) wins over a flip; else "other". */
function outcomeOf(effects) {
	const text = JSON.stringify(effects);
	if (/"kind":"endGame","result":"loss"/.test(text)) return "loss";
	return text.includes("\"kind\":\"flipCard\"") ? "flip" : "other";
}
// src/view/deck-top.ts
/**
* The faceup top card of a player's deck (Magik, 45030a) and whether it can be played right now.
*
* Every fact here is the engine's: which card shows (`shownDeckTop`) and whether the play is legal and why not
* (`legalActions`, which lists the top card as a `playCard` entry, legal or illegal, with the engine's own message). The price comes from `playCostOf` through the hand's own card view, which
* already includes the permission's reduction. Nothing is recomputed on the client.
*/
/** The card showing on top of `playerId`'s deck, or null when the deck is facedown or empty. */
var shownTopOf = (state, playerId, deps) => shownDeckTop(state, deps, playerId);
/**
* The play status of `topId`, the card `shownTopOf` returned, from the viewer's `actions`: the engine's own legal-action
* list, which carries the refusal and its wording. Without them (no legal list for this seat yet) nothing is playable,
* because a play is only ever offered from that list.
*/
function deckTopStatus(actions, topId) {
	if (!actions) return {
		playable: false,
		reason: null,
		tag: null
	};
	if (actions.kind === "choice") return {
		playable: false,
		reason: "Answer the open decision first",
		tag: "decide first"
	};
	if (actions.kind !== "turn" && actions.kind !== "notYourTurn") return {
		playable: false,
		reason: null,
		tag: null
	};
	const isTop = (entry) => entry.action.kind === "playCard" && entry.action.instanceId === topId;
	if (actions.legal.some(isTop)) return {
		playable: true,
		reason: null,
		tag: null
	};
	const illegal = actions.illegal.find(isTop);
	if (illegal) {
		const tag = illegal.reason === "insufficient_resources" ? "can't afford" : illegal.reason === "limit_reached" ? "used" : "can't play";
		return {
			playable: false,
			reason: illegal.message,
			tag
		};
	}
	return actions.kind === "notYourTurn" ? {
		playable: false,
		reason: "Not your turn",
		tag: "not your turn"
	} : {
		playable: false,
		reason: null,
		tag: "can't play"
	};
}
// src/view/play-area-order.ts
/**
* "By type" groups: allies, then supports, then upgrades, then every other type together (events and resources do not
* normally stay in play; a card treated as something else sorts under the type it reads as).
*/
var PLAY_AREA_TYPE_ORDER = [
	"ally",
	"support",
	"upgrade"
];
var typeRank = (type) => {
	const rank = type === void 0 ? -1 : PLAY_AREA_TYPE_ORDER.indexOf(type);
	return rank === -1 ? PLAY_AREA_TYPE_ORDER.length : rank;
};
/** `items` in the order `order` asks for: a new array, the input untouched; "played" returns them as given. */
function sortPlayArea(items, order, keyOf) {
	if (order === "played") return items;
	const keyed = items.map((item, index) => ({
		item,
		index,
		key: keyOf(item)
	}));
	const compare = (a, b) => {
		switch (order) {
			case "type": return typeRank(a.key.type) - typeRank(b.key.type);
			case "cost": {
				const left = a.key.cost ?? Number.POSITIVE_INFINITY;
				const right = b.key.cost ?? Number.POSITIVE_INFINITY;
				return left === right ? 0 : left < right ? -1 : 1;
			}
			case "name": return a.key.name.localeCompare(b.key.name, void 0, {
				sensitivity: "base",
				numeric: true
			});
		}
	};
	return keyed.sort((a, b) => compare(a, b) || a.index - b.index).map((entry) => entry.item);
}
// src/view/form-cards.ts
var isDoubleSided = (state, id) => {
	const card = cardOf(state, id);
	return card !== void 0 && "flipSide" in card && card.flipSide !== void 0 && card.flipSide !== null;
};
/**
* `me`'s own form cards, grouped by form type: those loose in their play area and the upgrades on their own identity.
* A group is a set of two or more cards, or a double-sided card the hero flips; a lone single-faced card is no set.
*/
function formCardGroupIds(state, me) {
	const loose = me.playArea.filter((id) => {
		const instance = getInstance(state, id);
		return instance?.attachedTo === null && instance.controllerId === me.playerId;
	});
	const onIdentity = (getInstance(state, me.identity.instanceId)?.attachments ?? []).filter((id) => cardOf(state, id)?.type === "upgrade" && getInstance(state, id)?.controllerId === me.playerId);
	const groups = /* @__PURE__ */ new Map();
	for (const id of [.../* @__PURE__ */ new Set([...loose, ...onIdentity])]) for (const formType of printedFormTypes(state, id)) {
		const ids = groups.get(formType) ?? [];
		ids.push(id);
		groups.set(formType, ids);
	}
	const named = (formType) => `${formType.charAt(0).toUpperCase()}${formType.slice(1)}`;
	return [...groups.entries()].filter(([, ids]) => ids.length >= 2 || ids.some((id) => isDoubleSided(state, id))).map(([formType, ids]) => ({
		formType,
		title: ids.length >= 2 ? `${named(formType)} forms` : `${named(formType)} form`,
		ids
	}));
}
/** The name on the face of a double-sided form card that is not showing ("Dense" while Intangible is up); null otherwise. */
function otherFormFaceName(state, id) {
	const card = cardOf(state, id);
	const instance = getInstance(state, id);
	if (!card || !instance || !("flipSide" in card) || !card.flipSide) return null;
	return instance.flipped ? card.name : card.flipSide.name;
}
/** Threat and counters on a form card ("3 threat · 2 all-purpose"), which Nick Fury's suit form gathers; null with none. */
function formCardTokens(state, id) {
	const instance = getInstance(state, id);
	if (!instance) return null;
	const parts = [...instance.threat > 0 ? [`${instance.threat} threat`] : [], ...Object.entries(instance.counters).filter(([, count]) => count > 0).map(([name, count]) => `${count} ${name}`)];
	return parts.length > 0 ? parts.join(" · ") : null;
}
// src/view/board-model.ts
/**
* The printed stats a `bonus` is measured against, or undefined when there are
* none to measure against.
*
* A facedown card has no printed number. `printedProfile` reports a facedown
* minion as all zeros, and Ultron's facedown Drones take their whole stat line
* from base overrides (ATK 1, SCH 1, HP 1), so measuring against that zero
* would have drawn a "+1" buff chip on every Drone in the game. Undefined
* gives the builder nothing to subtract, which keeps `bonus` true to its own
* promise: the table differs from *the card*, and here there is no card face.
*/
function printedStatsOf(state, id) {
	if (getInstance(state, id)?.facedownAs) return void 0;
	return printedProfile(state, id);
}
/**
* The shared tile builder: board panels and the Inspect sheet both call this, so
* the two can never disagree about what a buff looks like.
*/
function profileStatTiles(profile, printed, rows, current, max, stars = []) {
	const tiles = rows.map((stat) => {
		const dashed = (stat === "atk" || stat === "thw" || stat === "sch") && profile.missing.includes(stat);
		return {
			label: stat.toUpperCase(),
			value: dashed ? "—" : String(profile[stat]),
			bonus: dashed || !printed ? 0 : profile[stat] - printed[stat],
			...stars.includes(stat) ? { star: true } : {}
		};
	});
	if (current !== void 0 && max !== void 0) tiles.push({
		label: "HP",
		value: hpFraction(current, max),
		bonus: 0,
		...stars.includes("hp") ? { star: true } : {}
	});
	return tiles;
}
/** "HAND SIZE 3 · printed 1" when a modifier is at work, "HAND SIZE 4" when not. */
function handSizeChipText(chip) {
	return chip.value === chip.printed ? `HAND SIZE ${chip.value}` : `HAND SIZE ${chip.value} · printed ${chip.printed}`;
}
/** "Web-Shooter · 2 web · exhausted", "Crossbones' Armor · 2/5 damage" — everything a chip has room to say. */
function attachmentChipLabel(chip) {
	const damage = attachmentChipDamage(chip);
	return [attachmentChipText(chip), damage ? `${damage} damage` : null].filter(Boolean).join(" · ");
}
/**
* "3/5 damage" against the point a card's own text acts at, "3 damage" with no such point, or null when there is
* neither damage nor a threshold to show.
*/
function damageNote(damage, threshold) {
	if (threshold !== null) return `${damage}/${threshold} damage`;
	return damage > 0 ? `${damage} damage` : null;
}
/**
* What a compact villain tile (the multi-villain row) says beyond its stats: statuses in words, then each attachment
* and the card's own counters, "Stunned · Golden Horse · 1 power counter". Empty when the villain has none, so the
* tile draws nothing. The single-villain panel draws the same facts as chips; this is their one-line form.
*/
function compactVillainNote(panel) {
	return [
		...panel.statuses.map((pip) => {
			const word = pip.status.charAt(0).toUpperCase() + pip.status.slice(1);
			return pip.count > 1 ? `${word} ×${pip.count}` : word;
		}),
		...panel.attachments.map((chip) => attachmentChipText(chip)),
		counterNote(panel.counters)
	].filter(Boolean).join(" · ");
}
/** " · remove: spend 2 physical…", or just " · remove" when `iconCost` and the cost's icons follow it as their own text. */
function removalCostTail(cost, iconCost) {
	if (!cost) return "";
	return iconCost && cost.icons ? " · remove" : ` · ${removalCostText(cost)}`;
}
/**
* The chip's label without its damage: the part that may be clipped when the chip is narrow. `owed` (" · must use") goes
* ahead of the removal cost, which is the least of the chip's words: a narrow chip clips "remove: …", never "must use".
* With `iconCost`, a cost that has icons says only "remove" here and the caller draws `removalCost.icons` after it.
*/
function attachmentChipText(chip, owed = "", iconCost = false) {
	const goals = chip.counterGoals ?? {};
	const toward = Object.entries(goals).map(([name, goal]) => {
		return `${chip.counters.find((counter) => counter.name === name)?.count ?? 0}/${goal} ${name}`;
	});
	return [
		chip.name,
		...toward,
		...chip.counters.filter((counter) => !(counter.name in goals)).map((counter) => `${counter.count} ${counter.name}`),
		chip.ownedBy,
		chip.tuckedNote,
		chip.exhausted ? "exhausted" : null
	].filter(Boolean).join(" · ").concat(owed, removalCostTail(chip.removalCost, iconCost));
}
/**
* "2/5" against the point the attachment breaks at, "3" when it has none, or null with no damage and no break point.
* Drawn apart from the name so a narrow chip clips the name, never the number the table is watching.
*/
function attachmentChipDamage(chip) {
	if (chip.damageThreshold !== null) return `${chip.damage}/${chip.damageThreshold}`;
	return chip.damage > 0 ? `${chip.damage}` : null;
}
/** `attachmentChipDamage` with the word: "0/3 dmg", so a count on a chip never rests on its red alone. */
function attachmentChipDamageTag(chip) {
	const damage = attachmentChipDamage(chip);
	return damage === null ? null : `${damage} dmg`;
}
/** The encounter set's printed name, falling back to its id with the first letter raised for a set outside the pool. */
function encounterSetName(id) {
	return gameEncounterSetName(id) ?? id.charAt(0).toUpperCase() + id.slice(1);
}
/**
* Whether a card in the villain area reads the set-aside modular sets while the game runs (MojoMania's Wheel of
* Genres loses the game when the deck resets with none left). Thunderbolts also sets sets aside, but shuffles them
* all in during Setup: an empty list there is not a countdown, and "SET ASIDE 0 · NONE LEFT" would be a false alarm.
*/
function villainAreaReadsSetAside(state, deps) {
	return state.villainArea.some((id) => {
		const code = (state.instances[id]?.cardId)?.replace(/[ab]$/, "");
		if (!code) return false;
		return Object.entries(deps.abilities).some(([abilityKey, definition]) => abilityKey.startsWith(`${code}`) && /"(setAsideModularSetCount|placeSetAsideModularSet)"/.test(JSON.stringify(definition)));
	});
}
/**
* The set-aside footer's numbers. Null when the scenario set none aside, and when it set some aside but has none left
* and nothing in play counts them (Thunderbolts, after Setup shuffled its sets in).
*/
function setAsidePanel(state, deps) {
	if (state.setAsideModularSets === void 0) return null;
	if (state.setAsideModularSets.length === 0 && deps && !villainAreaReadsSetAside(state, deps)) return null;
	return {
		count: state.setAsideModularSets.length,
		names: state.setAsideModularSets.map((set) => encounterSetName(set.encounterSetId))
	};
}
/** The boost line of a card: the icon count, then a star when its boost area prints one. */
function boostLineOf(boostIcons, star) {
	return `BOOST ${boostIcons}${star ? " ★" : ""}`;
}
function formCardGroups(state, me) {
	return formCardGroupIds(state, me).map((group) => ({
		formType: group.formType,
		title: group.title,
		cards: group.ids.map((id) => ({
			instanceId: id,
			name: faceUpName(state, id),
			art: artFor(cardOf(state, id), faceOf(state, id)),
			active: getInstance(state, id)?.faceup === true,
			otherFace: otherFormFaceName(state, id),
			tokens: formCardTokens(state, id)
		}))
	}));
}
var ROMAN = [
	"I",
	"II",
	"III",
	"IV",
	"V"
];
/** The encounter discard is faceup, so its top card is public information. */
/**
* The faceup card on top of a discard pile. The engine puts a discarded card on
* top by *prepending* it (`moveCard(..., "top")`), so the top is index 0 — this
* used to read the last element, and the encounter discard showed the first
* card ever discarded instead of the latest.
*/
/** The shown encounter top's face, or null while the deck's top is facedown or the deck is empty. */
function encounterDeckTopArt(state, deps, deckId) {
	const top = shownEncounterTop(state, deps, deckId);
	return top === null ? null : artFor(cardOf(state, top), { kind: "front" });
}
function encounterDeckTopView(state, deps, deckId) {
	const top = shownEncounterTop(state, deps, deckId);
	if (top === null) return null;
	const boostIcons = boostIconsFor(state, deps, top);
	const star = hasStarIcon(state, top);
	return {
		instanceId: top,
		name: currentName(state, top) ?? cardOf(state, top)?.name ?? "Card",
		boostIcons,
		star,
		boostLine: boostLineOf(boostIcons, star)
	};
}
function topOfDiscard(state, pile) {
	const top = pile[0];
	return top ? artFor(cardOf(state, top), { kind: "front" }) : null;
}
function victoryTopOf(state) {
	const top = state.victoryDisplay[0];
	return top ? artFor(cardOf(state, top), faceOf(state, top)) : null;
}
/**
* Every separate deck this identity brings, by printed name — Doctor
* Strange's Invocation deck is the only one today, but this reads
* `PlayerState.separateDecks` itself rather than naming it, so a later
* identity with a deck of its own needs no client change.
*/
function separateDeckPiles(state, me) {
	return Object.entries(me.separateDecks).map(([name, pile]) => {
		const top = pile.deck[0] ?? null;
		const discardTop = pile.discard[0] ?? null;
		const definition = separateDeckDefinition(state, me.playerId, name);
		const family = definition?.cardFamily === "encounter" ? "encounter" : "player";
		const topFaceup = definition?.topCardFaceup ?? true;
		const noun = /\bdeck$/i.test(name) ? name : `${name} deck`;
		return {
			name,
			deckCount: pile.deck.length,
			discardCount: pile.discard.length,
			topInstanceId: top,
			topArt: top ? artFor(cardOf(state, top), faceOf(state, top)) : null,
			discardTopInstanceId: discardTop,
			discardTopArt: discardTop ? artFor(cardOf(state, discardTop), { kind: "front" }) : null,
			ownerLabel: `${possessiveName(playerName(state, me.playerId))} ${noun}`,
			family,
			topFaceup,
			hasDiscard: (definition?.discardPile ?? "own") !== "none",
			inspectable: topFaceup,
			hiddenNote: topFaceup ? null : `Facedown. No one may look at it. ${pile.deck.length} card${pile.deck.length === 1 ? "" : "s"}.`,
			outside: family === "encounter" ? outsideCardsOf(state, me.playerId, name, pile.deck) : []
		};
	});
}
/** "Hercules's", "Thor's": always 's, as the plan and the cards say it. */
var possessiveName = (name) => `${name}'s`;
/**
* The cards whose home is this encounter-card deck and that are out of it, in instance order, with where each is now.
* A revealed card is `dealtEncounter` while it is revealed; one in play sits in a play area or hangs on a card; a
* defeated or completed one is in the victory display (RRG 1.8 FAQ "Hercules Hero Pack - Labor Cards", p. 65).
*
* Each line leads with where the card is ("In play: Defeat the Hydra on Lernean Hydra"). It hangs under the pile's
* boxes, so a bare card name there read as the pile's own name (click-through F9: a card back captioned
* "DEFEAT THE HYDRA"); the place first says it is a card that left the deck, and a clipped tail loses only the host.
*/
function outsideCardsOf(state, playerId, deckName, inDeck) {
	const out = [];
	for (const instance of Object.values(state.instances)) {
		if (instance.ownerId !== playerId || instance.home.kind !== "separateDeck" || instance.home.name !== deckName) continue;
		if (inDeck.includes(instance.instanceId)) continue;
		const zone = locateCard(state, instance.instanceId);
		const name = currentName(state, instance.instanceId) ?? cardOf(state, instance.instanceId)?.name ?? "Card";
		const entry = (where, line) => {
			out.push({
				instanceId: instance.instanceId,
				name,
				where,
				line
			});
		};
		if (zone?.kind === "dealtEncounter") entry("revealed", `Revealing: ${name}`);
		else if (zone?.kind === "victoryDisplay") entry("victory display", `Victory display: ${name}`);
		else if (zone?.kind === "attachment") entry("attached", `In play: ${name} on ${faceUpName(state, zone.hostInstanceId)}`);
		else if (zone?.kind === "playArea") entry("in play", `In play: ${name}`);
	}
	return out;
}
/**
* "Hercules's Labor" for an encounter card a player owns (a Labor card; `isOwnedEncounterCard`), null for every other
* card. An encounter card all the same, so no one controls it: the label says whose deck it came from.
*/
function ownedEncounterLabel(state, id, short = false) {
	if (!isOwnedEncounterCard(state, id)) return null;
	const instance = getInstance(state, id);
	if (!instance || instance.ownerId === null || instance.home.kind !== "separateDeck") return null;
	const owner = playerName(state, instance.ownerId);
	return short ? `${instance.home.name} (${owner})` : `${possessiveName(owner)} ${instance.home.name}`;
}
/**
* "vs Spider-Man" for a villain or scheme that sits in a separate game area (Kang's per-player areas), naming the area's
* players; null for anything outside one, so a scenario with a single game area labels nothing.
*/
function areaLabelOf(state, id) {
	const area = state.gameAreas.find((candidate) => candidate.mainScheme?.instanceId === id || candidate.villainIds.includes(id) || candidate.sideSchemeIds.includes(id));
	if (!area || area.playerIds.length === 0) return null;
	return `vs ${area.playerIds.map((player) => playerName(state, player).replace(/\s*\([^)]*\)\s*$/, "")).join(" + ")}`;
}
/** A villain set aside or removed from the game is not on the table (Shadow Labyrinth's 2A with no chosen villain to reveal). */
function villainIsOut(state, id) {
	return state.encounterSetAside.includes(id) || state.removedFromGame.includes(id);
}
/**
* Every villain of the scenario, printed order, defeated ones included — The Wrecking Crew's Breakout has four;
* every other scenario so far has one. Built from `state.villains`/`state.activeVillainId` directly rather than
* from `activeVillain(state)`, which only ever names the one with the active counter.
*/
function villainPanels(state, deps) {
	const tucked = new Set(Object.values(state.instances).flatMap((instance) => instance.tucked));
	const row = state.villainRow;
	const rank = (id) => {
		const at = row ? row.indexOf(id) : -1;
		return at < 0 ? row?.length ?? 0 : at;
	};
	return (row ? [...state.villains].sort((a, b) => rank(a.instanceId) - rank(b.instanceId)) : state.villains).filter((villain) => !tucked.has(villain.instanceId)).filter((villain) => !villainIsOut(state, villain.instanceId)).filter((villain) => !(villain.defeated && getInstance(state, villain.instanceId)?.faceup === false)).map((villain) => ({
		panel: characterPanel(state, villain.instanceId, deps),
		active: villain.instanceId === state.activeVillainId,
		defeated: villain.defeated,
		activationOrder: (() => {
			const card = cardOf(state, villain.instanceId);
			return card?.type === "villain" ? card.activationOrder ?? null : null;
		})(),
		areaLabel: areaLabelOf(state, villain.instanceId),
		signatureScheme: villain.signatureSideSchemeId ? {
			scheme: schemePanel(state, villain.signatureSideSchemeId, deps, false),
			status: state.removedFromGame.includes(villain.signatureSideSchemeId) ? "removed" : state.villainArea.includes(villain.signatureSideSchemeId) ? "inPlay" : "setAside"
		} : null,
		deck: {
			deck: state.encounterDecks[villain.encounterDeckId]?.deck.length ?? 0,
			discard: state.encounterDecks[villain.encounterDeckId]?.discard.length ?? 0
		}
	}));
}
function boardModel(state, perspectiveId, deps, actions = null, playAreaOrder = "played", viewerSeats, handVisible = true) {
	const me = getPlayer(state, perspectiveId);
	if (!me) throw new Error(`no seat ${perspectiveId}`);
	const schemes = schemesInPlay(state);
	const otherMainSchemes = [...state.extraMainSchemes ?? [], ...state.gameAreas.flatMap((area) => area.mainScheme ? [area.mainScheme] : [])];
	const mainSchemeIds = /* @__PURE__ */ new Set([state.mainScheme.instanceId, ...otherMainSchemes.map((scheme) => scheme.instanceId)]);
	const scenarioAreas = scenarioAreaPanels(state, deps, [...mainSchemeIds]);
	const sideSchemes = schemes.filter((id) => !mainSchemeIds.has(id)).map((id) => schemePanel(state, id, deps, false));
	const formCards = formCardGroups(state, me);
	const inFormColumn = new Set(formCards.flatMap((group) => group.cards.map((card) => card.instanceId)));
	const model = {
		round: state.round,
		phase: phaseOf(state),
		stepLabel: stepLabel(state, perspectiveId, viewerSeats === void 0 ? [perspectiveId] : viewerSeats),
		competitive: null,
		meOut: outStatusOf(me),
		firstPlayerId: state.firstPlayerId,
		perspectiveId,
		villain: villainIsOut(state, activeVillain(state).instanceId) ? null : characterPanel(state, activeVillain(state).instanceId, deps),
		villains: villainPanels(state, deps),
		mainScheme: withAreaNotes(schemePanel(state, state.mainScheme.instanceId, deps, true), scenarioAreas),
		extraMainSchemes: otherMainSchemes.map((scheme) => schemePanel(state, scheme.instanceId, deps, true)),
		sideSchemes,
		minions: minionsOf(state).map((id) => characterPanel(state, id, deps)),
		environments: state.villainArea.filter((id) => cardOf(state, id)?.type === "environment").map((id) => environmentPanel(state, id, deps)),
		scenarioAreas,
		scenarioPlayAreas: scenarioPlayAreaPanels(state, deps),
		setAside: setAsidePanel(state, deps),
		scenarioDecks: scenarioDeckPanels(state),
		me: characterPanel(state, me.identity.instanceId, deps),
		myForm: me.identity.form,
		myPlayArea: sortPlayArea([...(getInstance(state, me.identity.instanceId)?.attachments ?? []).filter((id) => cardOf(state, id)?.type === "upgrade" && !me.playArea.includes(id) && !inFormColumn.has(id)), ...me.playArea.filter((id) => {
			if (isMinion(state, id)) return false;
			if (inFormColumn.has(id)) return false;
			const attachedTo = getInstance(state, id)?.attachedTo ?? null;
			return attachedTo === null || attachedTo === me.identity.instanceId;
		})], playAreaOrder, (id) => {
			const card = cardOf(state, id);
			return {
				type: card?.type,
				cost: card && "cost" in card && typeof card.cost === "number" ? card.cost : null,
				name: faceUpName(state, id)
			};
		}).map((id) => characterPanel(state, id, deps)),
		hand: handVisible ? [...me.hand.map((id) => handCardView(state, id, perspectiveId, deps)), ...playableOutsideHandOf(state, perspectiveId, deps).map(({ id, from }) => ({
			...handCardView(state, id, perspectiveId, deps),
			from
		}))] : [],
		handHidden: !handVisible,
		handLimit: me.hand.length,
		myHandSize: handSize(state, perspectiveId, deps),
		myPiles: {
			deck: me.deck.length,
			discard: me.discard.length
		},
		myDeckTop: myDeckTopView(state, perspectiveId, deps, actions),
		encounterPiles: {
			deck: activeEncounterDeck(state).deck.length,
			discard: activeEncounterDeck(state).discard.length
		},
		encounterRunsOut: encounterRunsOut(state, deps),
		myDeckRunsOut: playerDeckRunsOut(state, deps, perspectiveId),
		myDealt: [...me.dealtEncounter],
		myDiscard: me.discard,
		myDiscardTop: topOfDiscard(state, me.discard),
		encounterDiscardTop: topOfDiscard(state, activeEncounterDeck(state).discard),
		encounterDeckTopInstanceId: activeEncounterDeck(state).deck[0] ?? null,
		encounterDeckTopArt: encounterDeckTopArt(state, deps),
		encounterDeckTop: encounterDeckTopView(state, deps),
		encounterDiscardTopInstanceId: activeEncounterDeck(state).discard[0] ?? null,
		encounterDiscard: activeEncounterDeck(state).discard,
		victoryDisplay: state.victoryDisplay,
		victoryDisplayTop: victoryTopOf(state),
		separateDecks: separateDeckPiles(state, me),
		formCards,
		team: state.players.filter((player) => player.playerId !== perspectiveId).map((player) => seatRow(state, player.playerId, deps)),
		outcome: state.outcome,
		victoryCondition: state.scenarioRules.victoryCondition !== void 0 ? {
			count: state.victoryDisplay.length,
			target: state.scenarioRules.victoryCondition
		} : null
	};
	return state.teams ? scopeToViewerArea(model, state, perspectiveId, deps) : model;
}
var phaseOf = (state) => {
	switch (state.step.phase) {
		case "setup": return "setup";
		case "player": return "player";
		case "villain": return "villain";
		default: return "gameOver";
	}
};
/** The design's five-step villain phase, in the order `GameStep` runs them. */
var VILLAIN_STEPS = [
	"placeThreat",
	"enemyActivations",
	"dealEncounterCards",
	"revealEncounterCards",
	"passFirstPlayer"
];
/** How a seat that is out of the game reads, or null for a live one. */
function outStatusOf(player) {
	if (player.sittingOut === true) return "sittingOut";
	return player.eliminated ? "defeated" : null;
}
/** An identity's or villain's hit point dial stops at 0 (RRG 1.8 "Hit Points", p. 22); a token (ally, minion) is left as is. */
function dialValue(state, id, current) {
	if (current === void 0 || current >= 0) return current;
	return state.players.some((player) => player.identity.instanceId === id) || isVillain(state, id) ? 0 : current;
}
function stepLabel(state, perspectiveId, viewer) {
	const label = liveStepLabel(state, perspectiveId, viewer);
	if (state.outcome) return label;
	const out = outStatusOf(getPlayer(state, perspectiveId) ?? { eliminated: false });
	if (out === null) return label;
	const { step } = state;
	const tag = out === "sittingOut" ? "you are sitting out" : "you are out";
	if (step.phase === "player" && step.kind === "turn" && step.activePlayerId === perspectiveId) return out === "sittingOut" ? `${playerName(state, perspectiveId)} is sitting out` : `${playerName(state, perspectiveId)} is defeated`;
	return `${label} · ${tag}`;
}
function liveStepLabel(state, perspectiveId, viewer) {
	const { step } = state;
	if (state.outcome) return seatResultLabel(seatResultOf(state.outcome, state.teams, viewer));
	switch (step.phase) {
		case "setup": return step.kind === "mulligan" ? "Setup — mulligan" : "Setup — draw starting hands";
		case "player":
			if (step.kind !== "turn") return "End of player phase";
			return step.activePlayerId === perspectiveId ? `Your turn — ${playerName(state, step.activePlayerId)}` : `${playerName(state, step.activePlayerId)}'s turn`;
		case "villain": {
			const index = VILLAIN_STEPS.indexOf(step.kind);
			return index >= 0 ? `Villain phase · step ${index + 1} of 5` : "End of round";
		}
		default: return "Game over";
	}
}
/**
* The enemies in the left-to-right order the table draws them: the villains (in their row's order), then the minions
* (`minionsOf`). A list of targets sorted by this reads in the same order as the board (issue #357), so two facedown
* Drones can be told apart by where they sit.
*/
function enemyTableOrder(state, deps) {
	return [...villainPanels(state, deps).map((villain) => villain.panel.instanceId), ...minionsOf(state)];
}
/** Enemies in the villain area and engaged with a player, villain excluded. */
function minionsOf(state) {
	const fromVillainArea = state.villainArea.filter((id) => !isVillain(state, id) && isMinion(state, id));
	const engaged = state.players.flatMap((player) => minionsEngagedWith(state, player.playerId));
	return [
		...heldCharacters(state),
		...fromVillainArea,
		...engaged
	];
}
/** The seat an enemy is engaged with, named for a chip on the minion; null in a solo game or when unengaged. */
function engagedNameOf(state, seat) {
	if (seat === null || state.players.length < 2) return null;
	const name = playerName(state, seat);
	if (state.players.filter((player) => playerName(state, player.playerId) === name).length < 2) return name;
	return `${name} ${state.players.findIndex((player) => player.playerId === seat) + 1}`;
}
function characterPanel(state, id, deps) {
	const instance = getInstance(state, id);
	if (!instance) throw new Error(`no card instance ${id}`);
	const card = cardOf(state, id);
	const profile = characterProfile(state, id, deps);
	const current = dialValue(state, id, remainingHitPoints(state, id, deps));
	const max = maxHitPoints(state, id, deps);
	const seat = state.players.find((player) => player.identity.instanceId === id);
	const defeat = seat ? outStatusOf(seat) : null;
	const statuses = defeat ? [] : statusPips(instance);
	return {
		instanceId: id,
		name: displayName(state, instance, card),
		subtitle: subtitleOf(state, instance, card),
		traits: card ? traitsOf(state, id, deps) : [],
		keywords: keywordsOf(state, id, deps).map((keyword) => keyword.name),
		grantedKeywords: grantedKeywordLabels(state, id, deps),
		statuses,
		stats: defeat ? [] : statTiles(state, id, profile, identityForm(state, instance), current, max),
		art: artFor(card, faceOf(state, id)),
		hp: !defeat && current !== void 0 && max !== void 0 ? {
			current,
			max
		} : null,
		...defeat ? { defeat } : {},
		exhausted: defeat ? false : instance.exhausted,
		boostCount: instance.boostCards.length,
		...card && isLeaderCard(card) ? { leader: true } : {},
		...card?.type === "villain" && instance.boostCards.length > 0 ? { boostNote: boostNoteOf(instance.boostCards.length) } : {},
		engagedWith: instance.engagedWith,
		engagedName: engagedNameOf(state, instance.engagedWith),
		disabledActions: statuses.map(({ status }) => STATUS_DISABLES[status]).filter((action) => action !== null),
		attachments: attachmentChipsOf(state, instance, deps),
		counters: countersOf(state, id),
		damageNote: current === void 0 ? damageNote(instance.damage, breakPointOf(state, id, deps)) : null,
		threat: threatOnCard(state, id),
		ownerName: instance.ownerId !== null && instance.controllerId !== null && instance.ownerId !== instance.controllerId ? playerName(state, instance.ownerId) : null,
		ownedBy: remoteStandInLabel(state, id) ?? ownedEncounterLabel(state, id),
		countNote: giftReaderNote(state, id, controllerOf(state, id) ?? state.players[0].playerId, deps),
		...seat && !defeat ? { handSize: {
			value: handSize(state, seat.playerId, deps),
			printed: printedHandSize(state, seat.playerId)
		} } : {},
		effects: seatNotesOf(state, state.players.find((seat) => seat.identity.instanceId === id)?.playerId ?? null, deps),
		tucked: tuckedCardsUnder(state, id),
		tuckedCount: instance.tucked.length,
		heldBy: heldByOf(state, id),
		inactiveKeywords: inactiveKeywordsOf(state, id, deps)
	};
}
/** "2 facedown boost cards waiting", with when they are turned up. Counts only; the cards are never named. */
function boostNoteOf(count) {
	return `${count} facedown boost card${count === 1 ? "" : "s"} waiting, turned up at the next activation in addition to the one dealt`;
}
/** What a held minion's keywords do while it is held: Guard needs an engagement to protect, and it has none. */
function inactiveKeywordsOf(state, id, deps) {
	if (heldByOf(state, id)?.kind !== "held") return [];
	return keywordsOf(state, id, deps).filter((keyword) => keyword.name === "guard").map(keywordLabel);
}
/**
* "UNDER 2" for a tile with room for a count only, "UNDER 2 · Albert Moon, Facedown card" where the names fit. A facedown
* tucked card is only ever "Facedown card" (`tuckedCardsUnder`). Empty when nothing is tucked here.
*/
function tuckedLine(panel, names) {
	if (panel.tuckedCount === 0) return "";
	const head = `UNDER ${panel.tuckedCount}`;
	return names ? `${head} \u00b7 ${panel.tucked.map((card) => card.name).join(", ")}` : head;
}
/** What holds `id`, when it is a held minion or a captive ally on another card; null for every other card. */
function heldByOf(state, id) {
	const hostId = getInstance(state, id)?.attachedTo ?? null;
	if (hostId === null) return null;
	const kind = isHeldMinion(state, id) ? "held" : isCaptiveAlly(state, id) ? "captive" : null;
	if (kind === null) return null;
	return {
		kind,
		hostId,
		hostName: currentName(state, hostId) ?? cardOf(state, hostId)?.name ?? "a card"
	};
}
/** Held minions and captive allies in play, oldest first: the engine's own two predicates, so a rule is never restated. */
function heldCharacters(state) {
	const inPlay = new Set(cardsInPlay(state));
	return Object.values(state.instances).filter((instance) => instance.attachedTo !== null && inPlay.has(instance.instanceId)).map((instance) => instance.instanceId).filter((id) => heldByOf(state, id) !== null);
}
/**
* Lasting effects aimed at a seat, as the notes its panel and seat row wear.
* A "choose a player" effect that lingers (Helicarrier: "reduce the resource
* cost of the next card that player plays") otherwise leaves no trace on the
* table that it happened, or to whom.
*/
/** The seat's lasting effects and, for a hero with a Gift deck, the Gift count as the engine reads it. */
function seatNotesOf(state, playerId, deps) {
	const gift = playerId === null ? null : giftSeatNote(state, playerId, deps);
	return [...seatEffectsOf(state, playerId), ...gift ? [gift] : []];
}
function seatEffectsOf(state, playerId) {
	if (playerId === null) return [];
	const areaOf = (id) => state.gameAreas.find((area) => area.playerIds.includes(id))?.areaId ?? null;
	const reduction = state.lastingEffects.reduce((total, effect) => effect.kind === "costReduction" && (effect.playerId === playerId || effect.anyPlayer === true && areaOf(effect.playerId) === areaOf(playerId)) ? total + effect.amount : total, 0);
	return reduction > 0 ? [`next card costs ${reduction} less`] : [];
}
/**
* Which deck a hidden card came from, and therefore which back it shows.
*
* Decided from ownership, never from the card: `ownerId` is set for anything
* out of a player's deck and null for encounter and scenario cards, and which
* deck a facedown card came from is not a secret — the players watched it be
* dealt. Reading the card's own type here would be reading the thing the card
* is facedown to hide.
*/
function backKindOf(state, instance) {
	if (!instance) return "encounter";
	if (isVillain(state, instance.instanceId)) return "villain";
	return instance.ownerId !== null ? "player" : "encounter";
}
/**
* The Drone picture for a facedown Drone minion (#291), at the ATK the engine gives it now: what every player can
* read off the table, never the card underneath. Null for any other hidden card.
*/
function standInOf(state, instance) {
	if (!instance || !isDroneRole(instance.facedownAs)) return null;
	const atk = characterProfile(state, instance.instanceId, gameDeps())?.atk;
	return atk === void 0 ? null : {
		kind: "ultronDrone",
		atk
	};
}
/**
* Which printed face this instance is showing right now.
*
* A facedown card gets none: the engine deliberately says only what a facedown
* card is *treated as*, and drawing its front would leak what the players
* aren't allowed to see.
*/
function faceOf(state, instanceId, view) {
	const instance = getInstance(state, instanceId);
	const card = cardOf(state, instanceId);
	if (!instance || !card || !faceVisible(state, instanceId, view)) {
		const standIn = standInOf(state, instance);
		return standIn ? {
			kind: "back",
			back: backKindOf(state, instance),
			standIn
		} : {
			kind: "back",
			back: backKindOf(state, instance)
		};
	}
	switch (card.type) {
		case "hero_identity": {
			const player = state.players.find((seat) => seat.identity.instanceId === instance.instanceId);
			if (!player) return { kind: "hero" };
			if (player.identity.form === "alterEgo") return { kind: "alterEgo" };
			const formIndex = player.identity.heroFormIndex ?? 0;
			return formIndex > 0 ? {
				kind: "heroForm",
				index: formIndex
			} : { kind: "hero" };
		}
		case "villain": {
			if (isLooseVillainCard(state, instanceId)) {
				const side = villainSideShowing(card, instance.flipped === true);
				return {
					kind: "villainStage",
					sideIndex: Math.max(0, card.sides.indexOf(side)),
					stageIndex: 0
				};
			}
			const villain = villainOf(state, instanceId) ?? activeVillain(state);
			return {
				kind: "villainStage",
				sideIndex: Math.max(0, card.sides.findIndex((side) => side.side === villain.side)),
				stageIndex: villain.stageIndex
			};
		}
		case "main_scheme": return {
			kind: "mainSchemeStage",
			stageIndex: mainSchemeStateOf(state, instanceId)?.stageIndex ?? instance.mainSchemeStageIndex ?? state.mainScheme.stageIndex,
			side: "B"
		};
		default: return instance.flipped && otherFaceVisible(state, instanceId) && "flipSide" in card && card.flipSide ? { kind: "flipSide" } : { kind: "front" };
	}
}
/**
* The printed face an identity's ability belongs to, for a panel that is *about that ability* (a choice's source
* card, a trigger offer). Only the live face's abilities are ever active (`activeAbilityRefs`), so this is `faceOf`
* in every ordinary case; it differs only when the form changed between the ability being offered and drawn — then
* the panel still shows the side that prints it ("I Object!" is Jennifer Walters', not She-Hulk's). Any other card,
* or an ability no face of the identity prints, answers `faceOf`.
*/
function abilityFaceOf(state, instanceId, abilityId, view) {
	const live = faceOf(state, instanceId, view);
	const card = cardOf(state, instanceId);
	if (abilityId && card?.type === "main_scheme" && live.kind === "mainSchemeStage") {
		if (card.stages[live.stageIndex]?.aSide.abilities.some((ability) => ability.id === abilityId)) return {
			kind: "mainSchemeStage",
			stageIndex: live.stageIndex,
			side: "A"
		};
	}
	if (!abilityId || card?.type !== "hero_identity" || live.kind === "back") return live;
	const prints = (abilities) => abilities.some((ability) => ability.id === abilityId);
	const heroFormAbilities = (index) => index > 0 ? card.additionalHeroForms?.[index - 1]?.abilities ?? [] : card.hero.abilities;
	if (prints(live.kind === "alterEgo" ? card.alterEgo.abilities : heroFormAbilities(live.kind === "heroForm" ? live.index : 0))) return live;
	if (prints(card.alterEgo.abilities)) return { kind: "alterEgo" };
	if (prints(card.hero.abilities)) return { kind: "hero" };
	const index = (card.additionalHeroForms ?? []).findIndex((form) => prints(form.abilities));
	return index >= 0 ? {
		kind: "heroForm",
		index: index + 1
	} : live;
}
/** The form an identity card is showing, or null when the card isn't an identity. */
function identityForm(state, instance) {
	const player = state.players.find((seat) => seat.identity.instanceId === instance.instanceId);
	return player ? player.identity.form : null;
}
function displayName(state, instance, card) {
	if (!instance.faceup) {
		const traits = instance.facedownAs?.traits.join(" ");
		return traits ? traits : "Facedown card";
	}
	if (!card) return "Unknown card";
	if (card.type === "hero_identity") {
		const player = state.players.find((seat) => seat.identity.instanceId === instance.instanceId);
		if (!player) return heroFaceDisplayName(card);
		return qualifiedHeroName(card, identityFace(state, player).face.faceName);
	}
	return currentName(state, instance.instanceId) ?? card.name;
}
function subtitleOf(state, instance, card) {
	if (!card) return "";
	switch (card.type) {
		case "villain": {
			if (isLooseVillainCard(state, instance.instanceId)) return instance.treatedAs?.kind === "minion" ? "Minion (treated as)" : foeWord(card);
			if (state.pod?.neutral?.villainInstanceId === instance.instanceId) return "Neutral villain";
			const villain = villainOf(state, instance.instanceId) ?? activeVillain(state);
			const victory = state.scenarioRules.victoryCondition !== void 0 ? ` · Victory ${state.victoryDisplay.length}/${state.scenarioRules.victoryCondition}` : "";
			const letter = villainStageOf(state, instance.instanceId).stageLabel;
			if (letter) return `${foeWord(card)} · Side ${letter}${victory}`;
			return `${foeWord(card)} · Stage ${ROMAN[villain.stageIndex] ?? String(villain.stageIndex + 1)}${victory}`;
		}
		case "hero_identity": {
			const player = state.players.find((seat) => seat.identity.instanceId === instance.instanceId);
			if (!player && instance.treatedAs?.kind === "minion") return "Minion (treated as)";
			const form = player?.identity.form ?? "hero";
			const label = (player ? deckAspects(state, player.playerId) : []).map(aspectLabel).join(" + ");
			return `${form === "hero" ? "Hero" : "Alter-ego"}${label ? ` · ${label}` : ""}`;
		}
		case "minion": return instance.treatedAs?.kind === "ally" ? "Ally (treated as)" : "Minion";
		case "ally": return instance.treatedAs?.kind === "minion" ? "Minion (treated as)" : "Ally";
		case "upgrade": return "Upgrade";
		case "support": return "Support";
		case "environment": return "Environment";
		default: return card.type.replace(/_/g, " ");
	}
}
/**
* A deck is built around one aspect, so the seat's aspect is the aspect of its
* non-basic, non-hero-specific cards. Derived rather than stored because the
* engine has no use for it — only the panel subtitle does.
*/
function deckAspect(state, playerId) {
	return deckAspects(state, playerId)[0] ?? null;
}
/**
* Every aspect tied for the most cards in a player's cards, in first-seen order: one for an ordinary deck, all four for
* Adam Warlock, whose deckbuilding needs an equal number from each ("Avatar of Life", `mts` 21031a).
*/
function deckAspects(state, playerId) {
	const player = getPlayer(state, playerId);
	if (!player) return [];
	const counts = /* @__PURE__ */ new Map();
	for (const id of [
		...player.deck,
		...player.hand,
		...player.discard,
		...player.playArea
	]) {
		const card = cardOf(state, id);
		if (!card || !("aspect" in card)) continue;
		const aspect = card.aspect;
		if (aspect === "basic" || aspect.startsWith("hero:")) continue;
		counts.set(aspect, (counts.get(aspect) ?? 0) + 1);
	}
	const most = Math.max(0, ...counts.values());
	return [...counts].filter(([, count]) => count === most && count > 0).map(([aspect]) => aspect);
}
var aspectLabel = (aspect) => aspectName(aspect);
function statusPips(instance) {
	const pips = [];
	if (instance.statuses.stunned > 0) pips.push({
		status: "stunned",
		count: instance.statuses.stunned
	});
	if (instance.statuses.confused > 0) pips.push({
		status: "confused",
		count: instance.statuses.confused
	});
	if (instance.statuses.tough > 0) pips.push({
		status: "tough",
		count: instance.statuses.tough
	});
	const exposed = instance.counters.exposed ?? 0;
	if (exposed > 0) pips.push({
		status: "exposed",
		count: exposed
	});
	return pips;
}
/**
* The stat triplet the design shows, in the order each kind of character prints
* them. A stat printed "—" renders as a dash: the RRG is explicit that a dash
* is not a zero, and the player has to be able to tell them apart.
*/
function statTiles(state, id, profile, form, current, max) {
	if (!profile) return [];
	return profileStatTiles(profile, printedStatsOf(state, id), profile.kind === "identity" ? form === "alterEgo" ? ["rec"] : [
		"thw",
		"atk",
		"def"
	] : profile.kind === "ally" ? ["thw", "atk"] : ["atk", "sch"], current, max, statStarsOf(state, id));
}
/**
* The stage as the card prints it ("2", or "2B" on a lettered branch), never the stage's position in the card's own
* `stages` list: a card can list several stages that share a printed number (Mansion Attack's main scheme has four
* stage 2 cards), so the position would name a stage that does not exist.
*/
function printedStageOf(stage) {
	return `${stage.stageNumber}${stage.stageLetter?.toUpperCase() ?? ""}`;
}
function schemePanel(state, id, deps, isMain) {
	const instance = getInstance(state, id);
	if (!instance) throw new Error(`no card instance ${id}`);
	const card = cardOf(state, id);
	if (isMain) {
		const scheme = mainSchemeStateOf(state, id) ?? state.mainScheme;
		const stage = mainSchemeStageOf(state, scheme);
		const accel = scheme.accelerationTokens;
		const attachments = attachmentChipsOf(state, instance, deps);
		const attachedNote = attachments.length > 0 ? ` · ${attachments.map((a) => a.name).join(", ")}` : "";
		const perRound = perRoundThreatOf(state, deps, id);
		const perRoundNote = perRound ? ` · ${perRoundLabel(perRound)}` : accel > 0 ? ` · Accel ×${accel}` : "";
		return {
			instanceId: id,
			name: stage.name ?? card?.name ?? "Main scheme",
			subtitle: `Main scheme ${printedStageOf(stage)}${perRoundNote}${instance.tucked.length > 0 ? ` · ${instance.tucked.length} tucked` : ""}${attachedNote}`,
			threat: instance.threat,
			target: stage.dashedValues?.includes("targetThreat") ? null : mainSchemeValue(state, "targetThreat", deps, scheme),
			meterMax: stage.dashedValues?.includes("targetThreat") ? null : mainSchemeValue(state, "targetThreat", deps, scheme),
			...stage.dashedValues?.includes("targetThreat") ? { targetDashed: true } : {},
			isMain: true,
			areaLabel: areaLabelOf(state, id),
			crisis: iconsOn(state, deps, id, "crisis") > 0,
			accelerationTokens: accel,
			perRound,
			tuckedCount: instance.tucked.length,
			...schemeTuckFields(state, id, stage.dashedValues?.includes("targetThreat") ? null : mainSchemeValue(state, "targetThreat", deps, scheme)),
			art: artFor(card, faceOf(state, id)),
			attachments,
			counters: countersOf(state, id)
		};
	}
	const crisis = iconsOn(state, deps, id, "crisis") > 0;
	const signatureOf = state.villains.find((villain) => villain.signatureSideSchemeId === id);
	const villainName = signatureOf ? currentName(state, signatureOf.instanceId) ?? cardOf(state, signatureOf.instanceId)?.name ?? null : null;
	return {
		instanceId: id,
		name: card?.name ?? "Side scheme",
		subtitle: `Side scheme${crisis ? " · Crisis" : ""}${villainName ? ` · ${villainName}` : ""}${instance.tucked.length > 0 ? ` · ${instance.tucked.length} tucked` : ""}${remoteStandInLabel(state, id) ? ` · ${remoteStandInLabel(state, id)}` : ""}`,
		threat: instance.threat,
		target: null,
		meterMax: card?.type === "side_scheme" || card?.type === "player_side_scheme" ? Math.max(scaleIn(state, card.startingThreat), instance.threat) : null,
		...card?.type === "player_side_scheme" ? { playerScheme: true } : {},
		isMain: false,
		areaLabel: areaLabelOf(state, id),
		crisis,
		accelerationTokens: 0,
		tuckedCount: instance.tucked.length,
		...schemeTuckFields(state, id, null),
		art: artFor(card, { kind: "front" }),
		attachments: attachmentChipsOf(state, instance, deps),
		counters: countersOf(state, id)
	};
}
/** The tucked list and its words for a scheme panel (docs/phase7-wave10.md §3.15); the target is the engine's number. */
function schemeTuckFields(state, id, target) {
	const tucked = tuckedCardsUnder(state, id);
	if (tucked.length === 0) return {
		tucked,
		tuckedLabel: null,
		targetNote: null
	};
	const facedown = tucked.filter((card) => !card.faceup).length;
	const allAllies = tucked.every((card) => cardOf(state, card.instanceId)?.type === "ally");
	return {
		tucked,
		tuckedLabel: facedown === tucked.length && allAllies ? `Defeated allies, facedown: ${facedown}` : `Under this scheme: ${tucked.length}${facedown > 0 ? `, ${facedown} facedown` : ""}`,
		targetNote: target === null ? null : `Target ${target}, ${tucked.length} under it`
	};
}
/**
* `CardInstance.attachments`, as chips — shared by `characterPanel` and `schemePanel`: Odin attached to the main
* scheme captive-side faceup (Hela, `mts` 21139a, docs/phase7-wave4.md §3.8) and Focused Defense attached to
* whichever main scheme is active (Tower Defense, `mts` 21101, §3.2) are both scheme attachments, not character
* ones, and used to be invisible for it — `SchemePanel` had no `attachments` field at all.
*/
function attachmentChipsOf(state, instance, deps) {
	return instance.attachments.map((attachmentId) => {
		const attachmentInstance = getInstance(state, attachmentId);
		const faceup = attachmentInstance?.faceup ?? true;
		return {
			instanceId: attachmentId,
			name: faceup ? currentName(state, attachmentId) ?? cardOf(state, attachmentId)?.name ?? "Attachment" : "Facedown card",
			exhausted: attachmentInstance?.exhausted ?? false,
			counters: countersOf(state, attachmentId),
			damage: attachmentInstance?.damage ?? 0,
			damageThreshold: faceup ? breakPointOf(state, attachmentId, deps) : null,
			faceup,
			ownedBy: ownedEncounterLabel(state, attachmentId, true),
			...faceup ? { removalCost: removalCostOf(state, deps, attachmentId) } : {},
			...tuckFacts(state, attachmentId, deps),
			...faceup && Object.keys(counterGoalsOf(state, attachmentId, deps)).length > 0 ? { counterGoals: counterGoalsOf(state, attachmentId, deps) } : {}
		};
	});
}
/**
* What a card holds under it against what it may hold (`tuckLimitOf`): the cards, the count, the engine's maximum and the
* words for them. The client never counts room itself: a maximum is the engine's number or there is none.
*/
function tuckFacts(state, id, deps) {
	const tucked = tuckedCardsUnder(state, id);
	const tuckMax = tuckLimitOf(state, deps, id);
	return {
		tucked,
		tuckedCount: tucked.length,
		tuckMax,
		tuckedNote: tuckMax !== null ? `${tucked.length} of ${tuckMax} tucked` : tucked.length > 0 ? `${tucked.length} tucked` : null
	};
}
/** Every scenario deck in play, by name, in `GameState.scenarioDecks`' own (insertion) order. */
function scenarioDeckPanels(state) {
	return Object.entries(state.scenarioDecks ?? {}).map(([name, deck]) => {
		const topId = deck.discard[0] ?? null;
		return {
			name,
			deckCount: deck.deck.length,
			discardCount: deck.discard.length,
			hasDiscard: deck.discardPile !== "none",
			discardTopInstanceId: topId,
			discardTopArt: topId ? artFor(cardOf(state, topId), faceOf(state, topId)) : null,
			discard: deck.discard
		};
	});
}
/** `schemeIds` are the main schemes whose own text may set a limit; without `deps` no limit is read. */
function scenarioAreaPanels(state, deps, schemeIds = [state.mainScheme.instanceId]) {
	const limits = deps ? scenarioAreaLimitsOf(state, schemeIds, deps) : {};
	return Object.entries(state.scenarioAreas ?? {}).map(([name, instanceIds]) => ({
		name,
		instanceIds,
		topArt: instanceIds[0] ? artFor(cardOf(state, instanceIds[0]), faceOf(state, instanceIds[0])) : null,
		count: instanceIds.length,
		limit: limits[name] ?? null
	}));
}
/** The main scheme's panel with a line per scenario area (`SchemeAreaNote`); the panel as it was when there is none. */
function withAreaNotes(scheme, areas) {
	return areas.length === 0 ? scheme : {
		...scheme,
		areaNotes: areas.map(schemeAreaNote)
	};
}
function schemeAreaNote(area) {
	return {
		name: area.name,
		count: area.count,
		limit: area.limit,
		instanceIds: area.instanceIds,
		caption: area.limit === null ? area.name : `${area.name} · lose at ${area.limit}`,
		urgent: area.limit !== null && area.count >= area.limit - 1
	};
}
/** "3/5", or a bare "3" when nothing sets a limit: the count the scheme's strip and the pile tile show. */
function scenarioAreaTag(area) {
	return area.limit === null ? String(area.count) : `${area.count}/${area.limit}`;
}
/**
* Every in-play scenario area, in the order they were created, each with its cards in the order they entered it.
* Built from `state.scenarioPlayAreas` alone; empty when the game has none.
*/
function scenarioPlayAreaPanels(state, deps) {
	const neutralName = state.pod?.neutral?.area ?? null;
	return Object.entries(state.scenarioPlayAreas ?? {}).map(([name, area]) => {
		const cards = area.cards.map((id) => {
			const neutral = name === neutralName ? neutralCard(state, id, deps) : null;
			if (neutral) return neutral;
			const panel = characterPanel(state, id, deps);
			const scheme = cardOf(state, id)?.type === "side_scheme" || cardOf(state, id)?.type === "player_side_scheme" ? schemePanel(state, id, deps, false) : null;
			return {
				instanceId: id,
				name: panel.name,
				subtitle: scheme?.subtitle ?? panel.subtitle,
				panel,
				scheme,
				threat: scheme?.threat ?? panel.threat,
				note: null
			};
		});
		return {
			name,
			closed: area.closed,
			neutral: name === neutralName,
			cards,
			count: cards.length
		};
	});
}
/**
* One of the pod's two neutral cards (docs/phase7-wave9.md §3.59, §3.66): Loki, God of Lies or Worlds Collide. Neither
* is a `VillainState` or a `MainSchemeState`, and neither keeps its numbers on its own instance: the hit points and
* the threat are the pod's shared record (`sharedVillain`, `sharedScheme`), so those are what the panels read. Null
* for any other card.
*/
function neutralCard(state, id, deps) {
	const villain = sharedVillain(state);
	const scheme = sharedScheme(state);
	if (villain && villain.instanceId === id) {
		const base = characterPanel(state, id, deps);
		const remaining = Math.max(0, villain.remaining);
		const tiles = [{
			label: "HP",
			value: hpFraction(remaining, villain.hp),
			bonus: 0
		}];
		const panel = {
			...base,
			hp: {
				current: remaining,
				max: villain.hp
			},
			stats: tiles
		};
		return {
			instanceId: id,
			name: panel.name,
			subtitle: panel.subtitle,
			panel,
			scheme: null,
			threat: 0,
			note: villain.flipped ? "Flipped · defeat him to win" : villain.flipAtRemaining === null ? null : `Flips at ${villain.flipAtRemaining} left`
		};
	}
	if (scheme && scheme.instanceId === id) {
		const card = cardOf(state, id);
		const instance = getInstance(state, id);
		const name = currentName(state, id) ?? card?.name ?? "Worlds Collide";
		const panel = {
			instanceId: id,
			name,
			subtitle: "Neutral scheme",
			threat: scheme.threat,
			target: scheme.target,
			meterMax: scheme.target,
			isMain: true,
			crisis: false,
			accelerationTokens: 0,
			tuckedCount: instance?.tucked.length ?? 0,
			...schemeTuckFields(state, id, null),
			art: artFor(card, faceOf(state, id)),
			attachments: instance ? attachmentChipsOf(state, instance, deps) : [],
			counters: countersOf(state, id)
		};
		return {
			instanceId: id,
			name,
			subtitle: panel.subtitle,
			panel: characterPanel(state, id, deps),
			scheme: panel,
			threat: scheme.threat,
			note: scheme.status === "schemeCompleted" ? "Complete · defeat Loki or lose" : scheme.status === "lost" ? "Complete · you lose" : `Lose at ${scheme.target} threat`
		};
	}
	return null;
}
function environmentPanel(state, id, deps) {
	const card = cardOf(state, id);
	const instance = getInstance(state, id);
	const damage = instance?.damage ?? 0;
	const damageAt = breakPointOf(state, id, deps);
	const damageEntry = damageAt !== null || damage > 0 ? [{
		name: "damage",
		count: damage,
		...damageAt !== null ? { limit: damageAt } : {}
	}] : [];
	const tucked = tuckedCardsUnder(state, id);
	const limits = counterLimitsOf(state, id, deps);
	const held = countersOf(state, id);
	const threat = threatOnCard(state, id);
	const goal = threatGoalOf(state, id, deps);
	const threatEntry = goal !== null || threat > 0 ? [{
		name: "threat",
		count: threat,
		...goal ? { limit: goal.goal } : {},
		...goal?.outcome === "loss" ? { danger: true } : {}
	}] : [];
	const goalNote = goal?.outcome === "loss" ? `Lose at ${goal.goal}` : goal?.outcome === "flip" ? `Flips at ${goal.goal}` : null;
	const counters = [
		...damageEntry,
		...threatEntry,
		...held.map((counter) => counter.name in limits ? {
			...counter,
			limit: limits[counter.name]
		} : counter),
		...Object.entries(limits).filter(([name]) => !held.some((counter) => counter.name === name)).map(([name, limit]) => ({
			name,
			count: 0,
			limit
		}))
	];
	return {
		instanceId: id,
		name: currentName(state, id) ?? card?.name ?? "Environment",
		subtitle: goalNote ?? "Environment",
		counters,
		art: artFor(card, faceOf(state, id)),
		damage,
		tucked,
		tuckedCount: tucked.length,
		attachments: instance ? attachmentChipsOf(state, instance, deps) : []
	};
}
/** The cards tucked under `id`, in order, faceup ones named and facedown ones only counted. */
function tuckedCardsUnder(state, id) {
	return (getInstance(state, id)?.tucked ?? []).map((tuckedId) => {
		const faceup = getInstance(state, tuckedId)?.faceup !== false;
		const card = cardOf(state, tuckedId);
		return {
			instanceId: tuckedId,
			faceup,
			name: faceup ? currentName(state, tuckedId) ?? card?.name ?? "Card" : "Facedown card",
			art: faceup ? artFor(card, faceOf(state, tuckedId)) : null
		};
	});
}
/** Threat on a card that is not a scheme: a scheme's threat is its meter, drawn by `SchemePanel`. */
function threatOnCard(state, id) {
	const type = cardOf(state, id)?.type;
	if (type === void 0 || type === "main_scheme" || type === "side_scheme") return 0;
	return Math.max(0, getInstance(state, id)?.threat ?? 0);
}
/** "2 threat" for a card holding threat, null at 0: the line the panel strip and Inspect both say. */
function threatNote(threat) {
	return threat > 0 ? `${threat} threat` : null;
}
/**
* "3 ratings counters, 1 time counter": every counter kind on a card spelled out, so a bare "3 ratings" never has to
* be read as a stat. Null when the card holds none.
*/
function counterNote(counters, goals = {}, limits = {}) {
	const shown = [...counters, ...Object.keys({
		...goals,
		...limits
	}).filter((name) => !counters.some((counter) => counter.name === name)).map((name) => ({
		name,
		count: 0
	}))];
	if (shown.length === 0) return null;
	return shown.map((counter) => {
		const goal = goals[counter.name];
		const limit = limits[counter.name];
		if (limit !== void 0 && goal === void 0) return `${counter.count}/${limit} ${counter.name} counters (max)`;
		const noun = `${counter.name} counter${counter.count === 1 && goal === void 0 ? "" : "s"}`;
		return goal === void 0 ? `${counter.count} ${noun}` : `${counter.count} of ${goal} ${noun}`;
	}).join(", ");
}
/** The mission's internal mark of its own defeat, read by its back face; never shown. */
var INTERNAL_AREA_COUNTER = "defeated";
/** Every counter kind on a card, in a stable order, skipping kinds that have run to zero. */
function countersOf(state, id) {
	const inArea = scenarioPlayAreaOf(state, id) !== null;
	return Object.entries(getInstance(state, id)?.counters ?? {}).filter(([name, count]) => count > 0 && name !== "exposed" && !(inArea && name === INTERNAL_AREA_COUNTER)).map(([name, count]) => ({
		name,
		count
	}));
}
function handCardView(state, id, playerId, deps) {
	const card = cardOf(state, id);
	if (!card) return {
		instanceId: id,
		name: "Unknown card",
		typeLine: "",
		cost: null,
		currentCost: null,
		costSources: [],
		countNote: null,
		rulesText: "",
		resourceIcons: [],
		art: null,
		landscape: false,
		from: null
	};
	const traits = "traits" in card ? card.traits : [];
	const typeLine = [card.type.replace(/_/g, " "), ...traits.slice(0, 1)].join(" · ").toUpperCase();
	const price = playCostOf(state, playerId, id, deps);
	return {
		instanceId: id,
		name: card.name,
		typeLine,
		cost: price?.printed ?? null,
		currentCost: price?.current ?? null,
		costSources: price ? costSourceNames(state, price) : [],
		countNote: giftReaderNote(state, id, playerId, deps),
		rulesText: "text" in card ? card.text.current : "",
		resourceIcons: resourceIconList(handCardResources(state, deps, id, playerId, null)),
		art: artFor(card, { kind: "front" }),
		landscape: isLandscapeType(card.type),
		from: null
	};
}
/** Card types printed sideways: the schemes. */
function isLandscapeType(type) {
	return type === "player_side_scheme" || type === "side_scheme" || type === "main_scheme";
}
/**
* The cards this player may play from somewhere other than their hand (`playableOutsideHand`, `@mc/engine`), with
* where each one is: attached to a card in play (Hawkeye's Quiver) or in their discard pile. Attached cards first, in
* play order, then the discard from the top.
*/
function myDeckTopView(state, playerId, deps, actions) {
	const top = shownTopOf(state, playerId, deps);
	if (top === null) return null;
	return {
		card: handCardView(state, top, playerId, deps),
		...deckTopStatus(actions, top)
	};
}
function playableOutsideHandOf(state, playerId, deps) {
	const player = state.players.find((seat) => seat.playerId === playerId);
	if (!player) return [];
	const attached = cardsInPlay(state).flatMap((host) => (getInstance(state, host)?.attachments ?? []).filter((id) => playableOutsideHand(state, deps, playerId, id)).map((id) => ({
		id,
		from: `on ${cardOf(state, host)?.name ?? "a card in play"}`
	})));
	const discard = player.discard.filter((id) => playableOutsideHand(state, deps, playerId, id)).map((id) => ({
		id,
		from: "in your discard"
	}));
	return [...attached, ...discard];
}
/** The distinct names behind a price change, in the engine's own order. A card can't be its own reason. */
function costSourceNames(state, price) {
	const names = [];
	for (const { sourceInstanceId } of price.contributions) {
		const name = faceUpName(state, sourceInstanceId);
		if (name && !names.includes(name)) names.push(name);
	}
	return names;
}
/** A resource pool flattened to one entry per icon, for drawing pips. */
function resourceIconList(pool) {
	const icons = [];
	for (const type of [
		"physical",
		"mental",
		"energy",
		"wild"
	]) for (let i = 0; i < pool[type]; i++) icons.push(type);
	return icons;
}
function shownSeatTop(state, playerId, deps) {
	const id = shownTopOf(state, playerId, deps);
	return id === null ? null : {
		instanceId: id,
		name: cardOf(state, id)?.name ?? "A card"
	};
}
function seatRow(state, playerId, deps) {
	const player = getPlayer(state, playerId);
	if (!player) throw new Error(`no seat ${playerId}`);
	const identity = player.identity.instanceId;
	const current = dialValue(state, identity, remainingHitPoints(state, identity, deps));
	const max = maxHitPoints(state, identity, deps);
	const instance = getInstance(state, identity);
	const { step } = state;
	return {
		playerId,
		name: playerName(state, playerId),
		form: player.identity.form,
		hp: current !== void 0 && max !== void 0 ? {
			current,
			max
		} : null,
		handCount: player.hand.length,
		minionCount: player.playArea.filter((id) => isMinion(state, id)).length,
		statuses: instance ? statusPips(instance) : [],
		isFirstPlayer: state.firstPlayerId === playerId,
		shownTop: shownSeatTop(state, playerId, deps),
		eliminated: player.eliminated,
		sittingOut: player.sittingOut === true,
		done: !player.eliminated && step.phase === "player" && step.kind === "turn" ? step.activePlayerId !== playerId && !step.remainingPlayerIds.includes(playerId) : false,
		identityInstanceId: identity,
		effects: seatEffectsOf(state, playerId),
		borrowed: player.playArea.flatMap((id) => {
			const ownerId = getInstance(state, id)?.ownerId ?? null;
			return ownerId !== null && ownerId !== playerId ? [`${cardOf(state, id)?.name ?? "a card"} · from ${playerName(state, ownerId)}`] : [];
		}),
		dealtFacedown: [...player.dealtEncounter]
	};
}
/** The keywords a card has that it does not print, worded as the table prints them ("Retaliate 1"). */
function grantedKeywordLabels(state, id, deps) {
	const printed = new Set(printedKeywordsOf(state, id, deps).map(keywordLabel));
	return keywordsOf(state, id, deps).map(keywordLabel).filter((text) => !printed.has(text));
}
/**
* "In South Table" for a stand-in of a card that sits in another table's game area (a remote attack or thwart, Epic
* Multiplayer #882; `CardInstance.remoteOf`): the tile says where the card really is, so it is not read as one in this
* area. Null for every other card.
*/
function remoteStandInLabel(state, id) {
	const remote = getInstance(state, id)?.remoteOf;
	if (!remote) return null;
	const table = seatContext()?.room.epic?.tables.find((x) => x.id === remote.groupId);
	return t("epic.badge.in", { table: table?.name ?? remote.groupId });
}
var sideWord = (side) => t(side === "registration" ? "comp.side.registration" : "comp.side.resistance");
/** The whose-turn line in words, for the viewer's side. */
function competitiveTurnLine(activeSide, phase, mine) {
	const params = {
		side: sideWord(activeSide),
		phase: t(phase === "hero" ? "comp.phase.hero" : "comp.phase.villain")
	};
	return t(mine ? "comp.turn.activeYours" : "comp.turn.inactive", params);
}
var areaOfCardId = (state, id) => areaOfCard(state, id)?.areaId ?? null;
/** The minions in a game area: in its villain area, or engaged with, or held by, its players. */
function minionsInArea(state, areaId) {
	return minionsOf(state).filter((id) => areaOfCardId(state, id) === areaId);
}
function competitiveAreaView(state, team, deps) {
	const area = state.gameAreas.find((candidate) => candidate.areaId === team.areaId);
	const leaderId = area?.activeVillainId ?? null;
	const leader = leaderId ? characterPanel(state, leaderId, deps) : null;
	const scheme = area?.mainScheme ?? [state.mainScheme, ...state.extraMainSchemes ?? []].find((candidate) => candidate.gameAreaId === area?.areaId) ?? null;
	const panel = scheme ? schemePanel(state, scheme.instanceId, deps, true) : null;
	const deckId = leaderId ? villainOf(state, leaderId)?.encounterDeckId : void 0;
	return {
		side: team.side ?? "registration",
		leader: leader ? {
			name: leader.name,
			hp: leader.hp,
			instanceId: leader.instanceId
		} : null,
		mainScheme: panel ? {
			name: panel.name,
			threat: panel.threat,
			target: panel.target
		} : null,
		minionCount: area ? minionsInArea(state, area.areaId).length : 0,
		sideSchemeCount: area?.sideSchemeIds.length ?? 0,
		heroes: team.playerIds.map((playerId) => {
			const row = seatRow(state, playerId, deps);
			return {
				playerId,
				name: row.name,
				hp: row.hp,
				handCount: row.handCount,
				eliminated: row.eliminated
			};
		}),
		encounterDeck: deckId ? state.encounterDecks[deckId]?.deck.length ?? 0 : 0
	};
}
/**
* The model for a game with two teams: the area-bound parts (the leader and its schemes, the minions, the encounter
* deck) are the viewer's own game area's (the scenario their team faces), and the other side is a compact strip. The
* engine still holds one flat state; this reads the area each part is in (`areaOfCard`) and never adds a rule.
*/
function scopeToViewerArea(model, state, perspectiveId, deps) {
	const teams = state.teams ?? [];
	const mine = teams.find((team) => team.playerIds.includes(perspectiveId));
	const theirs = teams.find((team) => team !== mine);
	const area = mine ? state.gameAreas.find((candidate) => candidate.areaId === mine.areaId) : void 0;
	if (!mine || !theirs || !area || !mine.side || !theirs.side) return model;
	const schemeOf = (areaId) => [state.mainScheme, ...state.extraMainSchemes ?? []].find((scheme) => scheme.gameAreaId === areaId) ?? null;
	const mainScheme = area.mainScheme ?? schemeOf(area.areaId);
	const villainIds = new Set(area.villainIds);
	const villains = model.villains.filter((v) => villainIds.has(v.panel.instanceId)).map((v) => ({
		...v,
		active: v.panel.instanceId === area.activeVillainId
	}));
	const leaderId = area.activeVillainId;
	const deckId = (leaderId ? villainOf(state, leaderId) : void 0)?.encounterDeckId;
	const deck = deckId ? state.encounterDecks[deckId] : void 0;
	const activeTeam = teams.find((team) => team.teamId === state.activeTeamId) ?? mine;
	const phase = state.step.phase === "villain" ? "villain" : "hero";
	const active = activeTeam === mine;
	const activeSide = activeTeam.side ?? mine.side;
	const competitive = {
		mySide: mine.side,
		activeSide,
		phase,
		inactive: !active && !state.outcome,
		turnLine: competitiveTurnLine(activeSide, phase, active),
		other: competitiveAreaView(state, theirs, deps)
	};
	return {
		...model,
		stepLabel: state.outcome ? model.stepLabel : competitive.turnLine,
		competitive,
		villain: leaderId && !villainIsOut(state, leaderId) ? characterPanel(state, leaderId, deps) : null,
		villains,
		mainScheme: mainScheme ? schemePanel(state, mainScheme.instanceId, deps, true) : model.mainScheme,
		extraMainSchemes: [],
		sideSchemes: area.sideSchemeIds.map((id) => schemePanel(state, id, deps, false)),
		minions: minionsInArea(state, area.areaId).map((id) => characterPanel(state, id, deps)),
		environments: model.environments.filter((env) => areaOfCardId(state, env.instanceId) === area.areaId),
		encounterPiles: {
			deck: deck?.deck.length ?? 0,
			discard: deck?.discard.length ?? 0
		},
		encounterRunsOut: false,
		encounterDiscardTop: topOfDiscard(state, deck?.discard ?? []),
		encounterDeckTopInstanceId: deck?.deck[0] ?? null,
		encounterDeckTopArt: encounterDeckTopArt(state, deps, deckId),
		encounterDeckTop: encounterDeckTopView(state, deps, deckId),
		encounterDiscardTopInstanceId: deck?.discard[0] ?? null,
		encounterDiscard: deck?.discard ?? [],
		team: mine.playerIds.filter((id) => id !== perspectiveId).map((id) => seatRow(state, id, deps))
	};
}
export { hpFraction as $, resourceIconList as A, threatOnCard as B, handSizeChipText as C, printedStatsOf as D, ownedEncounterLabel as E, schemeAreaNote as F, perRoundHoverLine as G, tuckedCardsUnder as H, schemePanel as I, breakPointOf as J, keywordLabel as K, seatRow as L, scenarioAreaTag as M, scenarioDeckPanels as N, profileStatTiles as O, scenarioPlayAreaPanels as P, removalCostText as Q, setAsidePanel as R, handCardView as S, isLandscapeType as T, tuckedLine as U, tuckFacts as V, countChipText as W, counterGoalsOf as X, counterLimitsOf as Y, removalCostOf as Z, deckAspects as _, attachmentChipLabel as a, environmentPanel as b, boostLineOf as c, compactVillainNote as d, hpNumber as et, competitiveTurnLine as f, deckAspect as g, damageNote as h, attachmentChipDamageTag as i, scenarioAreaPanels as j, remoteStandInLabel as k, boostNoteOf as l, countersOf as m, areaLabelOf as n, attachmentChipText as o, counterNote as p, keywordNameOf as q, attachmentChipDamage as r, boardModel as s, abilityFaceOf as t, hpRatio as tt, characterPanel as u, enemyTableOrder as v, heldByOf as w, faceOf as x, engagedNameOf as y, threatNote as z };
