import { A as resourceIconList, B as threatOnCard, D as printedStatsOf, H as tuckedCardsUnder, J as breakPointOf, K as keywordLabel, O as profileStatTiles, Q as removalCostText, X as counterGoalsOf, Y as counterLimitsOf, Z as removalCostOf, h as damageNote, m as countersOf, p as counterNote, q as keywordNameOf, w as heldByOf, x as faceOf, z as threatNote } from "./board-model-BGIy28j4.js";
import { D as resourcesNotFor, Fr as traitsOf, Ft as remainingHitPoints, G as characterProfile, K as currentName, Mr as textBoxBlankFor, No as printedResources, P as offeredByOpenChoice, Pn as resourceIconsInPlay, Pr as textBoxBlankedFor, U as cardOf, Ut as sharedScheme, Wn as keywordsOf, Wt as sharedVillain, Xn as activeAbilityRefs, Z as getInstance, Zn as attackForbiddenBy, br as isAttackTarget, js as otherFaceVisible, kt as printedCostOf, sr as controllerOf, tr as cardsInPlay, ut as locateCard, v as generatedResources, vr as hitPointFloor, w as playCostOf, xt as maxHitPoints, y as handCardResources, zt as scenarioPlayAreaOf } from "./setup-DwgtlrGq.js";
import "./src-Bd5ah3Vu.js";
import { i as legalEntriesOf, t as abilityActionsFor } from "./highlights-Ps3aF7yr.js";
import { c as playerName, i as identityFaceName, m as faceVisible, n as faceUpName, t as cardName } from "./names-Bs13_Idf.js";
import { t as reverseHiddenNote } from "./hidden-reverse-OYP4jsIK.js";
import { C as textFingerprint, D as perPlayerCostOf, a as logLine, d as idleTriggerNotes, m as targetRefusalReason, n as beatTextWithStatus, v as balancedTextOf, x as localizedFaceOf } from "./log-lines-BpMwm75_.js";
import { kc as glossaryEntry } from "./src-CjKF1qqL.js";
import { h as printedFaceCodeOf, o as artFor, s as artLanguageNow } from "./art-source-BkYxbMUr.js";
import { i as qualifiedHeroName } from "./hero-names-Ca-JpI-O.js";
import { f as cardTextDisplay, p as cardTextDisplayEs, s as abilityLabelOf, t as foeWord } from "./foe-words-1gIsln3S.js";
import { a as maskedStageInspect } from "./civil-war-blind-Bu3a_911.js";
import { i as glossaryWordsOf, n as citeLabelOf, r as everyGlossaryEntry, u as resourceLimitOf } from "./rules-reference-B2qmc0io.js";
import { m as teamUpNoticeFor, o as poolTeamUpPairs, x as teamUpWhyNot } from "./team-up-model-BZr7LaEb.js";
import { t as aspectName } from "./aspect-stamp-CfxuPBrd.js";
/** The cards whose text forbids a basic attack by `id` on some target in play, in play order. */
function attackBarsOn(state, id, deps) {
	const bars = [];
	for (const target of cardsInPlay(state)) {
		if (target === id || !isAttackTarget(state, target, deps)) continue;
		const by = attackForbiddenBy(state, id, target, deps, true)?.byInstanceId;
		if (by && !bars.includes(by)) bars.push(by);
	}
	return bars;
}
var nameOf$1 = (state, id) => currentName(state, id) ?? cardOf(state, id)?.name ?? "A card";
/** "Encased in Ice", or "Encased in Ice, Frozen Over" for two: what bars `id` from attacking; null when nothing does. */
function attackBarName(state, id, deps) {
	const bars = attackBarsOn(state, id, deps);
	return bars.length > 0 ? [...new Set(bars.map((bar) => nameOf$1(state, bar)))].join(", ") : null;
}
/**
* The reason to show for an attack by `attackerId` the engine refused with `message`: the forbidding card's name when
* a rule forbids it (`attackForbiddenBy`, on `targetId` when given) and the message is the engine's catch-all, the
* engine's own message otherwise (a message that already names its card, "Seduced: you cannot make basic attacks").
*/
function attackRefusalWording(state, deps, attackerId, message, targetId) {
	if (message !== "a guard minion blocks attacks against the villain") return message;
	const by = targetId ? attackForbiddenBy(state, attackerId, targetId, deps, true)?.byInstanceId : null;
	const bar = by ? nameOf$1(state, by) : attackBarName(state, attackerId, deps);
	return bar ? `${bar} stops ${nameOf$1(state, attackerId)} attacking it` : message;
}
/** The Inspect line on a character whose attacks an attachment limits: "Limited by Encased in Ice". Null when nothing does. */
function attackBarNote(state, deps, id) {
	const bar = attackBarName(state, id, deps);
	return bar ? `Limited by ${bar}` : null;
}
/**
* `marks` with the engine's one refusal message replaced, for each barred attacker, by what bars it: the reason on the
* dimmed Attack button and on each enemy it cannot be aimed at. A target another attacker may still hit keeps no block,
* as `highlights` has it.
*/
function withAttackBarWording(marks, actions, state, deps) {
	if (actions?.kind !== "turn" && actions?.kind !== "notYourTurn") return marks;
	const entries = [...actions.legal, ...actions.illegal].filter((entry) => entry.action.kind === "basicAttack");
	if (entries.length === 0) return marks;
	const blocked = new Map(marks.blocked);
	for (const entry of entries) {
		if (entry.action.kind !== "basicAttack") continue;
		for (const target of entry.blockedTargets) {
			if (marks.anyTarget.has(target.instanceId)) continue;
			blocked.set(target.instanceId, attackRefusalWording(state, deps, entry.action.instanceId, target.message, target.instanceId));
		}
	}
	const refused = actions.illegal.find((entry) => entry.action.kind === "basicAttack");
	const basics = marks.basics.map((basic) => {
		if (basic.action !== "attack" || basic.enabled || !refused || refused.action.kind !== "basicAttack") return basic;
		if (basic.reason !== refused.message) return basic;
		return {
			...basic,
			reason: attackRefusalWording(state, deps, refused.action.instanceId, refused.message)
		};
	});
	return {
		...marks,
		blocked,
		basics
	};
}
// src/view/neutral-notes.ts
/**
* What the pod's two neutral cards (Loki, God of Lies and Worlds Collide) say about their shared numbers, for Inspect:
* their hit points and threat are the pod's shared record (`sharedVillain`, `sharedScheme`), not damage and threat on
* the instance, so the sheet's own damage and threat lines would read 0 for both. Null for every other card.
*
* Engine ask: none; both selectors exist. This only words them.
*/
function neutralNotes(state, id) {
	const villain = sharedVillain(state);
	if (villain && villain.instanceId === id) {
		const flip = villain.flipped ? "flipped: defeating him wins the game" : villain.flipAtRemaining === null ? null : `flips at ${villain.flipAtRemaining} left`;
		return {
			damage: [`${villain.remaining} of ${villain.hp} hit points left, shared by the whole pod`, flip].filter((part) => part !== null).join(" · "),
			threat: null
		};
	}
	const scheme = sharedScheme(state);
	if (scheme && scheme.instanceId === id) {
		const loss = scheme.status === "schemeCompleted" ? "complete: defeat Loki before the player phase ends or the players lose" : scheme.status === "lost" ? "complete: the players lose" : `the players lose at ${scheme.target}`;
		return {
			damage: null,
			threat: `${scheme.threat} of ${scheme.target} threat, shared by the whole pod · ${loss}`
		};
	}
	return null;
}
// src/view/forced-actions.ts
/** The `EngineErrorCode` End Turn is refused with while a Forced Action is owed. */
var FORCED_ACTION_CODE = "forced_action_outstanding";
/** Whether this ability is a "Forced Action" (`AbilityTriggerSpec action.forced`). */
var isForcedAbility = (deps, abilityId) => {
	const trigger = deps.abilities[abilityId]?.trigger;
	return trigger?.kind === "action" && trigger.forced === true;
};
/** The Forced Action abilities a card in play has (its active face), whether or not they can be used right now. */
function forcedAbilitiesOf(state, id, deps) {
	return activeAbilityRefs(state, id, deps).map((ref) => ref.id).filter((abilityId) => isForcedAbility(deps, abilityId));
}
/** The Forced Actions this seat owes right now, as the engine lists them usable (see the file comment). */
function owedForcedActions(actions, deps) {
	if (actions?.kind !== "turn") return [];
	return legalEntriesOf(actions).flatMap((entry) => entry.action.kind === "useAbility" && isForcedAbility(deps, entry.action.abilityId) ? [{
		instanceId: entry.action.instanceId,
		abilityId: entry.action.abilityId
	}] : []);
}
/** "Trance of Sloth", or "Trance of Sloth, Kiss of Temptation": the cards owed, each named once. */
function owedNames(state, owed) {
	return [...new Set(owed.map((action) => faceUpName(state, action.instanceId)))].join(", ");
}
/** "Use first: Trance of Sloth": End Turn's reason while Forced Actions are owed (the dimmed button's words). */
var endTurnOwedReason = (state, owed) => `Use first: ${owedNames(state, owed)}`;
/**
* `marks` with the owed Forced Actions marked (`Highlights.owed`: the card, with the words the board writes on it) and End
* Turn's refusal worded as a short reason naming the cards. Nothing changes when none is owed.
*/
function withForcedActions(marks, actions, state, deps) {
	const owed = owedForcedActions(actions, deps);
	if (owed.length === 0) return marks;
	const basics = marks.basics.map((basic) => basic.action === "endTurn" && !basic.enabled && basic.code === "forced_action_outstanding" ? {
		...basic,
		reason: endTurnOwedReason(state, owed)
	} : basic);
	return {
		...marks,
		basics,
		owed: new Set(owed.map((action) => action.instanceId))
	};
}
// src/view/card-history.ts
/**
* "This card, this game" — a per-instance trace, for the Inspect overlay (D08,
* P14; docs/phase4-screen-gaps.md §3 "W8": "Inspect: 'This card, this game':
* where the card has been, from the game log").
*
* `view/log-lines.ts`'s `LogState` is deliberately narrower than this needs: it
* drops the bookkeeping events (a card drawn, a card discarded from hand to pay
* a cost) that never earn a line on the shared table log, because a whole-table
* log that announced every draw would be unreadable. A single card's own
* history is exactly the opposite ask — "where has *this* card been" wants the
* draw and the discard-to-pay too — so this is a second, parallel fold over the
* same event stream, kept by `scenes/board.ts` for as long as the Board scene
* itself lives (i.e., the whole session; overlays launch on top of it, never
* replacing it). It reuses `logLine`'s exact wording for every event the two
* folds share, so a card's history never disagrees with what the table log
* already said about it.
*
* One entry per *command* (one call to `appendCardHistory`), not per event —
* "played, dealt 6, defeated" is one beat at the table, so it is one line here
* too, in the mono round tag the design prints ("2.04" — round 2, the 4th beat
* of that round). A resumed game's history starts empty from the point of
* resume, the same limitation `LogState` already has and for the same reason:
* neither is reconstructed from the saved log, only accumulated forward.
*/
var emptyCardHistoryLog = () => ({
	entries: [],
	round: 0,
	beat: 0
});
/** Appends one command's events as one entry. A no-op for an empty batch (a redraw with nothing new). */
function appendCardHistory(log, events, cap = 300) {
	if (events.length === 0) return log;
	let round = log.round;
	let beat = log.beat;
	for (const event of events) if (event.type === "roundStarted") {
		round = event.round;
		beat = 0;
	}
	beat += 1;
	const entries = [...log.entries, {
		round,
		beat,
		events
	}];
	return {
		entries: entries.length > cap ? entries.slice(entries.length - cap) : entries,
		round,
		beat
	};
}
/**
* Every instance id one event is "about" — broader than `log-lines.ts`'s own
* needs (which only cares what a *visible* line says), because a card's own
* history wants to know about it even where the table log stays silent (a
* boost card flipped, a card drawn). Pure and exported for its own test.
*/
function eventRefs(event) {
	switch (event.type) {
		case "cardMoved":
			if (event.to.kind === "dealtEncounter") return [event.instanceId];
			if (event.from.kind === "boost" && event.to.kind === "attachment") return [event.instanceId, event.to.hostInstanceId];
			return [];
		case "retaliateIgnoredByRanged": return [event.attackerInstanceId, event.targetInstanceId];
		case "cardDrawn":
		case "cardDiscardedFromHand":
		case "cardExhausted":
		case "cardReadied":
		case "cardDiscardedFromPlay":
		case "characterDefeated":
		case "schemeDefeated":
		case "villainStageAdvanced":
		case "villainStageRevealed":
		case "villainFlipped":
		case "villainSideSet":
		case "cardFlipped":
		case "cardEnteredOnOtherFace":
		case "encounterCardRevealed":
		case "statusGiven":
		case "leavePlayBlocked":
		case "cardPutIntoPlayFacedown":
		case "hitPointsSet":
		case "revealCancelled": return [event.instanceId];
		case "cardPlayed": return [event.instanceId];
		case "damageDealt":
		case "damagePlaced": return event.sourceInstanceId ? [event.targetInstanceId, event.sourceInstanceId] : [event.targetInstanceId];
		case "damagePrevented":
		case "damageHealed":
		case "healBlocked":
		case "damageCapped":
		case "damageDoubled":
		case "damageReduced": return [event.targetInstanceId];
		case "damageNotDealt": return event.sourceInstanceId ? [event.targetInstanceId, event.sourceInstanceId] : [event.targetInstanceId];
		case "threatPrevented": return [event.schemeInstanceId];
		case "threatPlaced":
		case "threatRemoved": return event.sourceInstanceId ? [event.schemeInstanceId, event.sourceInstanceId] : [event.schemeInstanceId];
		case "threatRemovalBlocked": return [event.schemeInstanceId];
		case "statusRemoved": return [event.instanceId];
		case "enemyActivated":
		case "activationSkipped": return [event.enemyInstanceId];
		case "activationCancelled": return [event.enemyInstanceId, event.byInstanceId];
		case "boostWithheld":
		case "activationBlocked": return [event.enemyInstanceId];
		case "consequentialDamageModified": return [event.instanceId];
		case "mainSchemeStageToVictoryDisplay": return [event.schemeInstanceId];
		case "boostCardDealt":
		case "boostCardFlipped": return [event.enemyInstanceId, event.instanceId];
		case "characterBoostCardFlipped": return [event.characterInstanceId, event.instanceId];
		case "boostCancelled": return [event.instanceId];
		case "boostIgnored":
		case "boostIconsMultiplied": return [event.enemyInstanceId, event.instanceId];
		case "boostIconsCounted": return [event.cardInstanceId];
		case "defenderDeclared": return [event.defenderInstanceId, event.attackInstanceId];
		case "defenderLeftPlay": return [
			event.defenderInstanceId,
			event.enemyInstanceId,
			event.targetInstanceId
		];
		case "attackResolved": return event.damageTo ? [
			event.enemyInstanceId,
			event.targetInstanceId,
			event.damageTo
		] : [event.enemyInstanceId, event.targetInstanceId];
		case "schemeResolved": return [event.enemyInstanceId, event.schemeInstanceId];
		case "activeVillainChanged": return [event.from, event.to];
		case "overkillSpilled": return [event.fromInstanceId, event.toInstanceId];
		case "excessDamageAsThreat": return [
			event.sourceInstanceId,
			event.targetInstanceId,
			event.schemeInstanceId
		];
		case "uniqueEntryBlocked": return [event.instanceId, event.matchedInstanceId];
		case "abilityResolved":
		case "abilityUseRecorded":
		case "putIntoPlayRefused": return [event.instanceId];
		case "resourcesGenerated":
		case "spentCardDoubled": return [event.instanceId];
		case "counterAdded":
		case "counterRemoved": return [event.instanceId];
		default: return [];
	}
}
/** "Drawn." / "Discarded to pay for X.": the two beats `log-lines.ts` deliberately keeps off the shared table log. */
function siblingWording(event, batch, state) {
	if (event.type === "cardDrawn") return "Drawn.";
	if (event.type === "cardDiscardedFromHand") {
		const why = event.why;
		if (why?.kind === "mulligan") return "Discarded in the mulligan.";
		if (why?.kind === "handSize") return "Discarded at the end of the phase.";
		if (why?.kind === "adjust") return "Discarded by Manual adjust.";
		if (why?.kind === "effect") return why.sourceInstanceId ? `Discarded by ${cardName(state, why.sourceInstanceId)}.` : "Discarded from hand.";
		if (why?.kind === "cost" && why.sourceInstanceId) return `Discarded to pay for ${cardName(state, why.sourceInstanceId)}'s cost.`;
		const playedFor = batch.find((sibling) => sibling.type === "cardPlayed" && sibling.instanceId !== event.instanceId);
		if (playedFor) return `Discarded to pay for ${cardName(state, playedFor.instanceId)}.`;
		const abilityFor = batch.find((sibling) => sibling.type === "abilityResolved" && sibling.instanceId !== event.instanceId);
		if (abilityFor) return `Discarded to pay for ${cardName(state, abilityFor.instanceId)}'s ability.`;
		return why ? "Discarded to pay a cost." : "Discarded from hand.";
	}
	return null;
}
/**
* `instanceId`'s own history, oldest first (newest last) — every batch that
* named it, each collapsed to one line (its distinct beats joined with " · ",
* so "played, dealt 6, defeated" reads as one row, matching the design's own
* "Played on Vibranium Thief · 6 damage · defeated.").
*/
function cardHistoryOf(log, instanceId, state, perspectiveId, deps) {
	const lines = [];
	const identity = cardOf(state, instanceId);
	const player = identity?.type === "hero_identity" ? state.players.find((candidate) => candidate.identity.instanceId === instanceId) : void 0;
	let form = null;
	if (identity?.type === "hero_identity" && player) {
		const first = log.entries.flatMap((entry) => entry.events).find((event) => event.type === "formChanged" && event.playerId === player.playerId);
		form = first && first.type === "formChanged" ? first.to === "hero" ? "alterEgo" : "hero" : player.identity.form;
	}
	for (const entry of log.entries) {
		const parts = [];
		for (const event of entry.events) {
			if (event.type === "formChanged" && player && event.playerId === player.playerId) form = event.to;
			if (!eventRefs(event).includes(instanceId)) continue;
			const faceNames = identity?.type === "hero_identity" && form ? /* @__PURE__ */ new Map([[instanceId, identityFaceName(identity, form)]]) : void 0;
			const text = siblingWording(event, entry.events, state) ?? statusWords(logLine(event, state, perspectiveId, deps, false, faceNames)) ?? null;
			if (text && !parts.includes(text)) parts.push(text);
		}
		if (parts.length === 0) continue;
		lines.push({
			id: `hist-${entry.round}-${entry.beat}`,
			roundTag: `${entry.round}.${String(entry.beat).padStart(2, "0")}`,
			round: entry.round,
			text: parts.join(" · ")
		});
	}
	return lines;
}
/** A logged beat as words alone (this surface draws no status chips), or undefined when the event logs nothing. */
function statusWords(beat) {
	return beat ? beatTextWithStatus(beat) : void 0;
}
// src/view/how-this-works.ts
var NOTES = /* @__PURE__ */ new Map();
function note(ids, text) {
	for (const id of ids) NOTES.set(id, text);
}
var range = (from, to) => Array.from({ length: to - from + 1 }, (_, index) => String(from + index));
note(["32001"], "Colossus can hold two tough status cards. Each hit discards only one of them.");
note(["32005"], "Generates one physical resource for each tough status card on Colossus, so spend it while they are stacked.");
note(["32006"], "Whenever Colossus loses a tough card, this can spend a steel counter and exhaust to give him a new one.");
note(["32030", "32031"], "Solid and Phased are her mass form, a form of its own. The card flips after she attacks or defends, and Phase Control flips it once a round, with no hero flip involved.");
note(["33001"], "Optic Blast costs one resource of any type and can only hit an enemy that has an upgrade attached.");
note(["33004"], "You take the first turn of the player phase. Your Temporary upgrades on minions stay in play past the end of the round.");
note([
	"33005",
	"33006",
	"33007"
], "Temporary: discarded at the end of the round unless Field Commander is keeping it on a minion.");
note(["34002"], "Removing the last power counter flips it to UNLEASHED (+2 ATK, -2 THW). Counters bring it back at 4 or more.");
note(["35002"], "The damage is a cost: if a tough card or anything else prevents some of it, you haven't paid and nothing is played.");
note(["36001"], "Weather Control swaps your Weather in play with one you choose from the facedown Weather deck, then resolves the new Weather's Special.");
note([
	"36002",
	"36003",
	"36004",
	"36005"
], "Permanent. Its Special only resolves when another ability, like Weather Control, tells you to.");
note(["37001"], "Throw de Card removes up to 3 counters but needs at least 1. Thief Extraordinaire's look at the encounter deck is private to you.");
note(["37006"], "What it gains depends on how many counters Throw de Card removed for this attack, and it still needs that interrupt.");
note(["38001", "38002"], "Touched waits off to the side until Skin Contact or Energy Transfer attaches it to another character. Rogue has that character's traits only while it stays there.");
note([
	"32188",
	"32194",
	"34017"
], "Labeled (thwart): it counts as a real thwart by you, so patrol or crisis on the main scheme can stop it.");
note(["32189"], "Counts as a defense and a thwart, so it can't be used while patrol or crisis stops you thwarting the main scheme.");
note(["32066"], "The first player controls Robert Kelly. He takes the damage of undefended enemy attacks against that player, and you lose if he leaves play.");
note(["32141"], "Magnet counters collect on the main scheme. At 3, it removes 3 and reveals the next Magnetic card from the encounter deck. They return to the pool when the scheme advances.");
note(["32087"], "Each time threat here reaches 5 per hero, the first player tucks a deck card under Operation Zero Tolerance and the threat drops by that much.");
note(["32100"], "Defeating this gives you a random set-aside Captive ally, put into play under your control.");
note(["32104"], "Allies that enemy attacks defeat go facedown under it. At 3 more cards than players, the players lose.");
note([...range(32159, 32163), ...range(38029, 38033)], "Teamwork: when it engages you and another minion with its trait is in play, it activates against you once its When Revealed has resolved.");
note(["32164"], "Only the When Defeated abilities resolve. The Acolyte minions stay in play.");
note(range(32176, 32195), "One use: it leaves the game and the campaign pool for good once its effect resolves.");
note(["39003", "39004"], "Each crowd flips at 5 ratings counters per hero and keeps them. At 10 per hero it ends the game.");
note(["39015"], "SHOW environments that would be discarded go to the bottom of the show deck, which player cards can't touch.");
note(["39016"], "The only way to reach the show deck: removing the last threat here reveals its top card and puts 3 threat per hero back.");
note(["39025"], "Threat on a character moves here when that character flips or leaves play.");
note(["39026"], "SPINNING waits for an encounter deck reset. STOPPED acts at the start of villain phase step 3, then flips back.");
note(["39030"], "Hinder 10 puts the threat on this card, not a scheme. Remove it or it moves to the main scheme when your turn ends.");
note([
	"39035",
	"39041",
	"39047",
	"39053",
	"39060",
	"39066"
], "Revealing a SHOW discards the other SETTING environments. It surges only if it came from the encounter deck.");
note(["39065"], "Incite 3 puts 3 threat on the main scheme when it is revealed. Peril locks out other players' help while you resolve it.");
note(["34031"], "Peril: while you resolve it, other players can't help you or play cards.");
note(["39071"], "An ally with an encounter back. Revealed, he joins the player who revealed him, and the card gains surge.");
note(["40130"], "The first player controls her, and her THW and ATK copy that player's hero. In alter-ego form they are 0. If she leaves play, you lose.");
note(["40006"], "Only Cable removes threat from it. His allies and other heroes can't.");
note(["40013"], "The side scheme returns with its starting threat and hinder, not revealed, then 4 threat moves onto it from the main scheme.");
note(["40040"], "One attack of 4 damage plus 1 per resource icon on the discarded card. Domino's wild counts twice.");
note(["40043"], "Shuffle it back and it counts no icons for the card that discarded it. Leave it in the discard pile and it counts 3.");
note(["40081"], "Cards under it are not in play. Each defeated villain goes under it, and with 3 villains under it the players win.");
note(["40132"], "He takes no damage while any Creeping Willow is in play, whoever it is engaged with.");
note(["41002"], "The Katana side is restricted. Past two restricted cards you discard another one, never a Psi blade, which is permanent.");
note(["43006"], "A plain Action, so it works in alter-ego or hero form. Divide 4 healing between your identity and Honey Badger.");
note(["43021"], "The four Specialists are set aside, not in any deck. Each player without a Specialization upgrade picks one.");
note(["44032"], "While it is in play your allies are exhausted and can't ready. On your turn other players can't resolve player card abilities.");
note(["44046"], "Alter-ego only. Costs 3 per player. A timer counts your break; End break heals every identity 1 per whole minute.");
note(["45001"], "Damage from an attack discards that many cards from your deck. Resource cards among them go to your hand; the rest stay in the discard pile.");
note(["45007"], "Bishop readies only if a resource card paid for it. Extra resources beyond the cost did not pay, and a cost of 0 never counts.");
note(["45008"], "You draw only if a resource card paid for it. Extra resources beyond the cost did not pay, and a cost of 0 never counts.");
note(["45030"], "In hero form your top card is faceup, and once per phase you may play it for 1 less. Her upgrades read its resource icon, and a wild icon counts as every type.");
note(["45032"], "Swap a card in your hand with the top card of your deck, as an action or when the villain phase begins.");
note([
	"45038",
	"45039",
	"45040"
], "Reads the top card of your deck when it resolves, so it can change what the card does. A wild icon counts as every type.");
note(["46001"], "\"Freeze!\" attaches a set-aside Frostbite when you make a basic attack or defense against an enemy. Frostbite returns when its host activates or leaves play.");
note(["46015", "46016"], "Needs an enemy with any upgrade attached. A Frostbite counts.");
note(["46009"], "Choose one: 4 damage and a Frostbite, or 6 damage to an enemy that already has a Frostbite attached.");
note([
	"47004",
	"47005",
	"47006",
	"47007",
	"47008",
	"47009",
	"47015"
], "Counts the different resource types that paid, not the cards. Extra resources beyond the cost did not pay. A wild counts as the type you declare.");
note(["47023"], "Changing to hero form on your turn costs 2 resources of the same type. Playing any Jubilee event removes this card from the game.");
note(["47019"], "The chosen player makes a basic attack or thwart with a character they control, at +1 THW and +1 ATK. It costs one charge counter.");
note(["48006"], "When the attached enemy attacks, discard it to make Nightcrawler the defender without exhausting him. That is a basic defense.");
note(["48007"], "One attack made of two parts: 3 damage to an enemy, then 3 to each enemy with Bamf! attached. Guard is checked for each enemy.");
note(["48033"], "A minion that schemes is dealt to that player as a facedown encounter card, then passed to the next player if there is one.");
note(["49001"], "Magnetic Pull discards until a MAGNETIC card, once per round, and adds it to your hand. Armor reads the icons discarded, and Old Grievances counts the cards.");
note(["49004"], "Reads the icons of the cards Magnetic Pull discarded, the MAGNETIC one too: mental +1 THW, physical +1 ATK, energy +1 DEF, each until the end of the round.");
note(["49006"], "Damage you would take goes onto this card instead of you. At 6 or more it is discarded.");
note(["49007"], "Hero form only, and not for ELITE minions. The attached minion cannot activate and its text box is blank.");
note(["49015"], "Every instance of attack damage to the chosen enemy this phase gets +1, so a multi-hit attack adds it each time.");
note(["49019"], "Adds the ally's matching power: the stat that actually powered your attack or thwart, not the other one.");
note(["45059"], "Threat on Gene Pool sets what he has: 3 retaliate 1, 6 also stalwart, 9 also an amplify icon.");
note([
	"45081",
	"45082",
	"45083",
	"45084"
], "Cannot be defeated while another villain has at least 1 hit point. The active counter moves right after a villain activates.");
note(["45090", "45091"], "Counts the villain as having at least 1 hit point. After you attack it, you resolve its Forced Response as if it just attacked you, then this is discarded.");
note(["45103"], "When Apocalypse would be defeated, he heals instead and this scheme loses threat equal to the numeral in his printed hit points.");
note(["45104"], "Threat cannot be removed from this scheme while a Prelate minion is in play.");
note(["45105"], "The Tyrant's Throne: threat cannot be removed while a Prelate is in play. Its other side, No Longer Worthy: Apocalypse takes no damage while a Prelate is in play, and defeating him wins.");
note(["45118"], "His attack resolves the Special on a Setting environment in play. With several in play, the resolving player chooses one.");
note([
	"45127",
	"45133",
	"45139"
], "Several Settings can be in play at once. A Special resolves when Dark Beast attacks you or a card asks for it.");
note(["45075"], "Permanent. At 3 more counters than players they clear: your nemesis minion activates, or the nemesis set comes in.");
note(["45147"], "Adds a power counter each villain phase. At 4, remove them and reveal the next Superpower card.");
note(["45171"], "Cannot be discarded. Exhaust it to make a mission attempt, or to reduce the next ally played to the mission by 2.");
note(["45176"], "A campaign reward. The attached ally gets +1 THW, +1 ATK and +1 hit point, and counts as having a wild resource icon too.");
note([
	"45166",
	"45167",
	"45168",
	"45169",
	"45170"
], "A mission: players cannot thwart it. Allies at the mission make attempts, and it cannot be defeated while any minion is there.");
note(["50001"], "Include exactly 3 off-aspect S.H.I.E.L.D. supports at their full copy limit, or none. Reassignment moves 1 all-purpose counter between S.H.I.E.L.D. supports once per round.");
note(["50034"], "Break Cover turns your suit to Assault whenever you attack. The threat you banked in Stealth can be spent on that same attack.");
note(["50035"], "Stealth: when an enemy would attack Nick himself it schemes instead, and 1 of that threat goes here while this holds 5 or less. Assault spends up to 3 threat for damage.");
note(["50024"], "Maria Hill and Nick Fury must both be in play, as heroes or allies. The 3 tokens can be counters or threat, in any mix, on supports or suit forms.");
note(["50028"], "Max 1 per player. It protects any card you control from an encounter card's discard, including cards in your hand or deck.");
note(["50051"], "A surge deals its card facedown, so this can answer it before it is revealed. Look at every dealt card and the deck top, then swap any.");
note(["50064"], "When you attack her, she first removes 1 threat from the main scheme. Only then do you discard the top encounter card and resolve its Preparation before the attack.");
note(["50070"], "Cards without a printed Preparation get this one. It resolves when Black Widow discards that card, and then this attachment is discarded.");
note(["50074"], "Cards without a printed Preparation get one that damages the attacking character. It resolves when Black Widow discards that card.");
note(["50086"], "At 0 hit points he resets to 8 (12 on the expert side) and 6 threat leaves the main scheme. He is never defeated, so defeat effects do not see him.");
note(["50103"], "At 0 hit points he loses 2 lock counters from a Holding Cell and resets to 10 (14 expert). With no Holding Cell in play, you win.");
note(["50165", "50166"], "At 0 hit points he resets, and 3 secret counters are removed from among the Board Member environments. The first player splits them.");
note(["50090"], "It gets 1 threat when a character is defeated, unless consequential damage did it. At 4 per player it flips to High, and on High that much threat loses the game.");
note([
	"50105",
	"50106",
	"50107",
	"50108"
], "The top cell is in play. Removing its last lock counter frees its ally. A freed ally that leaves play goes to the deck bottom, not the discard pile.");
note(["50129"], "He cannot be defeated until enough Thunderbolt minions are in the victory display. At 0 hit points he stays in play and keeps activating.");
note(["50130"], "Attacking a Thunderbolt minion engages it with you, even one held by Thunderbolt Backup. Each round's end holds the most damaged Thunderbolt.");
note(["50131"], "The last set-aside Thunderbolt is revealed, so its When Revealed resolves, then it is held. A held minion is engaged with nobody and does not activate.");
note(["50132"], "Only your identity attacking and damaging Citizen V offers the discard. An ally's attack does not.");
note(["50134"], "Your identity's attack counts, not an ally's. An enemy attacking you counts even when an ally defends.");
note(["50137"], "With no Thunderbolt minion in the victory display, the card still surges and is still removed from the game.");
note(["50171"], "The hero is an Elite minion with SCH equal to its THW, and keeps its traits. If this card leaves play, the hero is removed from the game.");
note(["50173"], "Attacking, thwarting or defending with an ally costs 1 more resource of any type. Your hero pays nothing extra.");
note([
	"50181",
	"50182",
	"50183"
], "At 4 secret counters (3 in expert mode) it flips to an attachment on the villain, keeping its secrets, and stays one all campaign. All three flipped loses.");
note(["50184"], "Places 1 secret counter on each Board Member card, flipped ones too. You may spend X resources of the type on the card to prevent X of them.");
note(range(50185, 50193), "Setup only. A different card means one with a title not in your deck, hand, discard pile or play area. Ignore this text during a scenario.");
note(["50167"], "Stage 1B lets you advance to the accusation. Each wrong guess puts a secret counter on every Board Member, and a wrong accused gets more.");
note(["50081"], "An ally that would leave play is tucked here instead, with threat equal to its cost. Defeating this scheme puts them all back in play.");
note(["50032"], "Only facedown Controlled minions engaged with a player have base 1 SCH, 1 ATK and 1 hit point.");
note(["51001"], "Inventor must take an eligible upgrade from your deck if one is there, plays it for 2 less, and shuffles. If none is there, the search fails.");
note(["51017"], "Removed threat goes onto a non-Elite minion. When its threat reaches its remaining hit points, Redemption attaches and you take control of it.");
note(["52001"], "Silk holds at most 4 tucked encounter cards, on either side. Silk Sense tucks a card you defeated or resolved, taken from the encounter discard pile.");
note(["52031"], "A player card that discards it from under your identity deals 2 damage: an effect, a cost, or Silk's 4-card cap.");
note(["53001"], "The top encounter card is faceup only in your player phase, in hero form. Eagle-Eyed discards the top card after you play an Aerial card.");
note(["53002", "53010"], "Not offered while the faceup top card has no icons. Stars and boost icons both count, and a facedown top card can still be discarded.");
note(["53003", "53004"], "The extra discard is not offered when the faceup top card has no icons. Stars and boost icons both count.");
note(["53005"], "Offered after an attacking enemy is given a boost card, not a scheme's. Swap it with the top card if you like, then draw for the icons on the boost card.");
note(["53012"], "Counts the icons on the card Eagle-Eyed discarded, even if Serpent Solutions dealt it away. Not offered with 0 icons.");
note(["53018"], "She keeps her bonuses only while the card that paid for her stays tucked: mental +2 THW, physical +2 ATK, energy +2 hit points, wild all three.");
note(["53021"], "Max 1 per player. Any player may spend the tucked resource card as if it were in their hand.");
note(["54014"], "One attack with a 3 damage hit for each weapon you exhaust, up to three. It is one attack, so After you attack answers once.");
note(["54017", "54023"], "Max 1 per player limits what you control. Winter, Widow, Soldier, Spy cannot put a second Aggressive Stance into play while you control one.");
note(["54035"], "The attached character can attack only this card. At 3 damage here, the extra moves to the character and this is discarded. That is not a defeat.");
note(["56084"], "Their leader is the enemy leader. The enemy team attaches it to a minion or that leader, one per character. It is discarded when it stops an attack's damage.");
note(["56190"], "You have no leader, so Iron Fist activates against you instead of attacking your leader. As a boost card, its attack on your leader does nothing.");
note(["56196"], "Cooperatively you have no leader's main scheme, so it removes no threat. It is still discarded after the leader schemes.");
note(["56008"], "The two 4 damage sentences are separate, so both may hit the same enemy. It costs 1 less for each minion engaged with you, down to 0.");
note(["56007"], "A minion with quickstrike attacks you first when it enters play, if you are in hero form. Then Hunted attaches and it is stunned.");
note(["56002"], "A minion with quickstrike attacks you first when it enters play, if you are in hero form. Then it is stunned and confused.");
note(["56038"], "You get the tough card after the attack, even if the damage defeated the attacker. If the attack is cancelled, you do not.");
note(["56016"], "Defeats the minion without dealing damage and ignores only its When Defeated abilities. Victory and other cards' responses still happen.");
note(["58002"], "Your energy events are tucked here after they resolve, up to three. Each adds 1 ATK. Only a basic attack discards them.");
note(["59003"], "If no side scheme can be found, this Labor card is discarded and goes to the bottom of the Labor deck.");
/** Civil War text that names competitive mode, which this game does not offer yet. */
function competitiveModeNote(text) {
	if (!/competitive mode/i.test(text)) return null;
	if (/\bOtherwise\b/.test(text)) return "Competitive mode is not in this game yet, so only the Otherwise part applies.";
	if (/cooperative mode/i.test(text)) return "Competitive mode is not in this game yet, so only the cooperative part applies.";
	return "Competitive mode is not in this game yet, so the competitive mode part does nothing.";
}
/** The printed id without its face letter: "34002a" and "34002b" are one card. */
var baseCardId = (id) => id.replace(/[ab]$/, "");
/** The one-line "How this works" note for `card`, or null for the great majority of cards that need none. */
function howThisWorksFor(card) {
	if (!card) return null;
	const written = NOTES.get(baseCardId(card.id));
	if (written) return written;
	return "text" in card ? competitiveModeNote(card.text.current) : null;
}
[...NOTES.keys()];
// src/view/inspect-notes.ts
/**
* Inspect lines for wave 8's in-play state that no stat tile or counter shows: a hit point floor a rule sets
* (`consideredRemainingHp`, §3.10), the resource icons a card is considered to have (`consideredResourceIcon`, §3.42)
* and what being in a scenario play area such as the mission area means for a card (§3.33, MC45 p. 5). Each answer is
* the engine's own (`hitPointFloor`, `resourceIconsInPlay`, `scenarioPlayAreaOf`); nothing here restates a rule.
*/
/**
* "Its text box is blank for Night Thrasher only": a per-player blank (`EffectSpec blankTextBox.forPlayers`) is blank to
* the players it names and to no one else, so the card's text still applies to the others. Null when there is none.
*/
function perPlayerBlankNote(state, deps, id) {
	const players = textBoxBlankedFor(state, id, deps);
	if (players.length === 0) return null;
	return `Its text box is blank for ${players.map((p) => playerName(state, p)).join(" and ")} only`;
}
/** "Considered to have at least 1 hit point", or null when no rule sets a floor on this card. */
function hitPointFloorNote(state, id, deps) {
	const floor = hitPointFloor(state, id, deps);
	if (floor === void 0) return null;
	return `Considered to have at least ${floor} hit point${floor === 1 ? "" : "s"}`;
}
var ICON_ORDER = [
	"physical",
	"mental",
	"energy",
	"wild"
];
/** A pool as a list of icons, a type once for each icon: `{ wild: 2 }` is `["wild", "wild"]`. */
var iconsOf = (pool) => ICON_ORDER.flatMap((type) => Array.from({ length: pool[type] }, () => type));
/**
* "Resource icons: energy, wild (not printed: wild)": the icons a card in play has now, with the ones a rule gives it
* set apart from the ones it prints. Null for a card that is not in play and for one with no considered icon: the
* printed icons are already on the card.
*/
function resourceIconNote(state, deps, id) {
	if (!cardsInPlay(state).includes(id)) return null;
	const { icons, considered } = resourceIconsInPlay(state, deps, id);
	const extra = iconsOf(considered);
	if (extra.length === 0) return null;
	return `Resource icons: ${iconsOf(icons).join(", ")} (not printed: ${extra.join(", ")})`;
}
/**
* What being in a scenario play area means for this card: no player controls it, a closed area is not reached by
* abilities that do not name it, and an ally there has a blank text box except for its traits; and, for any card, a
* per-player blank on it (`perPlayerBlankNote`). Empty for a card outside every such area with no per-player blank.
*/
function scenarioAreaNotes(state, deps, id) {
	const area = scenarioPlayAreaOf(state, id);
	const blankNote = perPlayerBlankNote(state, deps, id);
	if (area === null) return blankNote ? [blankNote] : [];
	const notes = [`In the ${area} area: in play, but no player controls it`];
	if (state.scenarioPlayAreas?.[area]?.closed) notes.push("Card abilities don't reach it unless they name the area");
	if (cardOf(state, id)?.type === "ally" && textBoxBlankFor(state, id, deps)) notes.push("Its text box is blank, except for traits");
	if (blankNote) notes.push(blankNote);
	return notes;
}
/**
* Where this card sits relative to another, when that is not a play area: the cards tucked under it (a facedown one is
* only counted, never named), the card it is tucked under, the card that holds it (a held minion, a captive ally) and,
* for an attachment sent to another host in the villain's place, whose "the villain" it now means. The cards attached
* to it and the one it is attached to are `attachedLinks`, which the sheet draws as links. Empty for a card with none
* of these.
*/
function placementNotes(state, id) {
	const notes = [];
	const under = tuckedCardsUnder(state, id);
	if (under.length > 0) notes.push(`Under it: ${under.map((card) => card.name).join(", ")}`);
	const host = Object.values(state.instances).find((instance) => instance.tucked.includes(id));
	if (host) {
		const name = currentName(state, host.instanceId) ?? cardOf(state, host.instanceId)?.name ?? "a card";
		notes.push(`Tucked under ${name}: not in play`);
	}
	const treated = getInstance(state, id)?.treatedAs;
	if (treated?.kind === "minion" && cardOf(state, id)?.type === "hero_identity") {
		const by = currentName(state, treated.source) ?? cardOf(state, treated.source)?.name ?? "a card";
		notes.push(`Treated as a minion by ${by}: no player controls it, and its printed text does not apply`);
	}
	const held = heldByOf(state, id);
	if (held?.kind === "held") notes.push(`Held by ${held.hostName}: in play, engaged with no player, does not activate`);
	if (held?.kind === "captive") notes.push(`Held by ${held.hostName}: under no player's control`);
	const instance = getInstance(state, id);
	if (instance?.villainAlias) {
		const alias = nameOf(state, instance.villainAlias);
		notes.push(`Sent to ${alias} instead of the villain: "the villain" in its text means ${alias}`);
	}
	return notes;
}
/** The links for `id`, or null for a card with no attachments that is attached to nothing. */
function attachedLinks(state, id) {
	const hostId = getInstance(state, id)?.attachedTo ?? null;
	const host = hostId !== null && !heldByOf(state, id) ? {
		instanceId: hostId,
		name: nameOf(state, hostId)
	} : null;
	const attachments = attachmentsOf(state, id).map(({ id: attachmentId, name }) => ({
		instanceId: attachmentId,
		name
	}));
	return host || attachments.length > 0 ? {
		host,
		attachments
	} : null;
}
var nameOf = (state, id) => currentName(state, id) ?? cardOf(state, id)?.name ?? "a card";
/** The faceup cards attached to this one, in the order they were attached (a facedown one is only counted by the tile). */
function attachmentsOf(state, id) {
	return (getInstance(state, id)?.attachments ?? []).flatMap((attachment) => getInstance(state, attachment)?.faceup === false ? [] : [{
		id: attachment,
		name: nameOf(state, attachment)
	}]);
}
/**
* The cards the sheet steps through (◂ ▸) when it is opened on a card with others under it or attached to it, or on one
* of those: the host first, then what is tucked under it in order, then what is attached to it. Empty for a card in no
* such role.
*/
function tuckedSiblings(state, id) {
	const own = getInstance(state, id)?.tucked ?? [];
	const attached = attachmentsOf(state, id).map((card) => card.id);
	if (own.length > 0 || attached.length > 0) return [
		id,
		...own,
		...attached
	];
	const instance = getInstance(state, id);
	const host = Object.values(state.instances).find((candidate) => candidate.tucked.includes(id));
	if (host) return [
		host.instanceId,
		...host.tucked,
		...attachmentsOf(state, host.instanceId).map((card) => card.id)
	];
	const owner = instance?.attachedTo ? getInstance(state, instance.attachedTo) : void 0;
	if (owner) return [
		owner.instanceId,
		...owner.tucked,
		...attachmentsOf(state, owner.instanceId).map((card) => card.id)
	];
	return [];
}
// src/view/inspect-model.ts
/**
* Everything the Inspect overlay shows about one card.
*
* The design's rule is that rules text longer than two sentences never goes on
* the table (Components.dc.html section 06) — so the table crops, and this is
* where the whole card lives: full current wording, the printed wording when
* errata changed it, flavor, keywords, traits, and the set/collector footer.
*
* It also answers "why can't I play this?" from the engine's own
* `legalActions`, so the overlay never forms an opinion of its own about
* legality: the message and the target list come from the engine.
*/
var SELF_REMOVAL = /remove (it|this card) from the campaign/i;
/** The notice for a card whose own text removes it from the campaign, or null. Read off the current wording. */
function campaignNoticeFor(rulesText) {
	if (!SELF_REMOVAL.test(rulesText)) return null;
	const entry = glossaryEntry("removedFromCampaign");
	return {
		heading: "Spent for good",
		text: "Once you use this card, it is removed from the campaign. Even if you lose this battle and retry, this card stays spent and removed. The game takes it out of your deck for you.",
		rulesQuery: entry?.displayName ?? "Removed from the campaign",
		linkLabel: entry ? `Rule: ${entry.displayName} (${citeLabelOf(entry.sources)})` : "Rule: Removed from the campaign"
	};
}
function inspectModel(state, instanceId, legal, perspectiveId, deps, opts = {}) {
	const history = opts.history ?? emptyCardHistoryLog();
	const payment = opts.payment ?? null;
	const instance = getInstance(state, instanceId);
	const card = cardOf(state, instanceId);
	const view = {
		viewer: offeredByOpenChoice(state, instanceId) ? state.pendingChoice?.playerId ?? perspectiveId : perspectiveId,
		deps
	};
	const hidden = !faceVisible(state, instanceId, view);
	if (!instance || !card || hidden) {
		const pile = facedownPileOf(state, instanceId);
		return {
			instanceId,
			name: pile ? pile.name : cardName(state, instanceId),
			typeLine: pile ? `Facedown · ${pile.count} card${pile.count === 1 ? "" : "s"}` : "Facedown",
			cost: null,
			perPlayerCost: null,
			currentCost: null,
			priceNote: null,
			resourceNote: null,
			rulesText: pile ? "These cards are facedown. Nothing about their faces is known to you." : "This card is facedown. Nothing about its face is known to you.",
			printedText: null,
			flavor: null,
			resourceIcons: [],
			stats: [],
			keywords: [],
			keywordChips: [],
			traits: instance?.facedownAs ? instance.facedownAs.traits : [],
			art: artFor(void 0, faceOf(state, instanceId)),
			footerLeft: "",
			footerRight: "",
			status: {
				playable: null,
				message: "",
				targets: []
			},
			abilities: [],
			hidden: true,
			timing: [],
			keywordDefinitions: [],
			history: cardHistoryOf(history, instanceId, state, perspectiveId, deps),
			damageNote: null,
			threatNote: null,
			counterNote: null,
			hitPointFloorNote: null,
			resourceIconNote: null,
			areaNotes: [],
			attackBarNote: null,
			attached: null,
			canPayAsResource: false,
			howItWorks: null,
			campaignNotice: null,
			teamUpNotice: null
		};
	}
	const profile = characterProfile(state, instanceId, deps);
	const current = remainingHitPoints(state, instanceId, deps);
	const max = maxHitPoints(state, instanceId, deps);
	const keywordChips = keywordsOf(state, instanceId, deps).map((keyword) => ({
		text: keywordLabel(keyword),
		glossaryId: glossaryIdOfKeyword(keyword)
	}));
	const asked = opts.face ?? faceOf(state, instanceId, view);
	const face = asked.kind === "flipSide" && !otherFaceVisible(state, instanceId) ? { kind: "front" } : asked;
	const deckTop = deckTopPlaysOf(state, instanceId, legal, perspectiveId, deps);
	return localizedSheet({
		instanceId,
		name: card.type === "hero_identity" || face.kind === "flipSide" ? faceNameOf(card, face) : cardName(state, instanceId, view),
		typeLine: typeLineOf(card, face),
		cost: "cost" in card && typeof card.cost === "number" ? printedCostOf(state, card) : null,
		perPlayerCost: perPlayerCostOf(state, card),
		currentCost: currentCostFor(state, perspectiveId, instanceId, card, deps),
		priceNote: priceNoteFor(state, perspectiveId, instanceId, deps),
		resourceNote: liveResourceNote(state, instanceId, card, deps) ?? resourceAbilityNote(state, instanceId, deps, payment) ?? notForNote(state, instanceId, deps),
		rulesText: cardTextDisplay(balancedTextOf(artFor(card, face)) ?? textOf(card, face).current),
		printedText: balancedTextOf(artFor(card, face)) === null ? errataDiff(card, face) : null,
		flavor: flavorOf(card, face),
		resourceIcons: resourceIconList(printedResources(card, face.kind === "flipSide")),
		stats: profile ? profileStatTiles(profile, printedStatsOf(state, instanceId), profile.kind === "identity" ? face.kind === "alterEgo" ? ["rec"] : [
			"thw",
			"atk",
			"def"
		] : profile.kind === "ally" ? ["thw", "atk"] : ["atk", "sch"], current, max) : [],
		keywords: keywordChips.map((chip) => chip.text),
		keywordChips,
		traits: traitsOf(state, instanceId, deps),
		art: artFor(card, face),
		footerLeft: footerLeftOf(card, face),
		footerRight: [card.unique ? "Unique" : null, `×${card.quantityInSet} in set`].filter(Boolean).join(" · "),
		status: deckTop.status ?? statusOf(state, instanceId, legal, perspectiveId, payment, deps),
		abilities: [...deckTop.plays, ...usableAbilitiesOf(state, instanceId, legal, deps)],
		hidden: false,
		timing: timingEntriesFor(state, instanceId, deps),
		keywordDefinitions: keywordDefinitionsFor(state, instanceId, deps),
		history: cardHistoryOf(history, instanceId, state, perspectiveId, deps),
		damageNote: neutralNotes(state, instanceId)?.damage ?? (current === void 0 ? damageNote(instance.damage, breakPointOf(state, instanceId, deps)) : null),
		threatNote: neutralNotes(state, instanceId)?.threat ?? threatNote(threatOnCard(state, instanceId)),
		counterNote: counterNote(countersOf(state, instanceId), counterGoalsOf(state, instanceId, deps), counterLimitsOf(state, instanceId, deps)),
		reverseNote: reverseHiddenNote(state, instanceId),
		forcedNote: forcedNoteOf(state, instanceId, legal, deps),
		hitPointFloorNote: hitPointFloorNote(state, instanceId, deps),
		resourceIconNote: resourceIconNote(state, deps, instanceId),
		areaNotes: [
			...scenarioAreaNotes(state, deps, instanceId),
			...placementNotes(state, instanceId),
			...removalNotes(state, deps, instanceId)
		],
		attackBarNote: attackBarNote(state, deps, instanceId),
		attached: attachedLinks(state, instanceId),
		canPayAsResource: payment !== null && payment.spendableInstanceIds.has(instanceId),
		howItWorks: howThisWorksFor(card),
		campaignNotice: campaignNoticeFor(textOf(card, face).current),
		teamUpNotice: teamUpNoticeFor(state, card, instanceId, poolTeamUpPairs(state))
	}, card, face);
}
/**
* What the viewer pays to play this card right now, from the engine's own price (`playCostOf`), which a Play button
* prints instead of the scan's pip. The printed cost when the engine has no price for it, null for a card with none.
*/
function currentCostFor(state, perspectiveId, instanceId, card, deps) {
	const printed = "cost" in card && typeof card.cost === "number" ? card.cost : null;
	if (printed === null) return null;
	return playCostOf(state, perspectiveId, instanceId, deps)?.current ?? printed;
}
/**
* "Steve Rogers: 3 → 2" — the cards changing this card's price, and the price they change it to. Null when the
* table charges exactly what the card prints, which is most cards most of the time.
*
* Priced for the viewer, since a cost modifier can be one seat's and not another's, and with no attachment host:
* an upgrade's host isn't chosen until the play is under way, so a host-conditional price isn't earned yet.
*/
function priceNoteFor(state, perspectiveId, instanceId, deps) {
	const price = playCostOf(state, perspectiveId, instanceId, deps);
	if (!price || price.current === price.printed) return null;
	const names = [];
	for (const { sourceInstanceId } of price.contributions) {
		if (sourceInstanceId === instanceId) continue;
		const name = faceUpName(state, sourceInstanceId);
		if (name && !names.includes(name)) names.push(name);
	}
	return `${names.length > 0 ? `${names.join(", ")}: ` : ""}${price.printed} → ${price.current}`;
}
/** The hand-resource rule a card's own constant ability sets (`handGenerates`, docs/phase7-wave4.md §3.38), if any. */
function handGenerationOf(card, deps) {
	const refs = "abilities" in card ? card.abilities : [];
	for (const ref of refs) {
		const trigger = deps.abilities[ref.id]?.trigger;
		if (trigger?.kind === "constant" && trigger.handGenerates !== void 0) return trigger.handGenerates;
	}
}
/** "ally you control", from the query a per-card generation counts. */
function describeCounted(query) {
	const kinds = (query.categories ?? []).map((category) => category.replace(/_/g, " ")).join(" or ") || "card";
	return query.controller === "you" ? `${kinds} you control` : kinds;
}
/** "1 wild per ally you control, up to 3": a per-card generation in words, or null for any other kind. */
function perCardClause(generation) {
	if (typeof generation !== "object" || !("kind" in generation) || generation.kind !== "perCard") return null;
	const cap = generation.max !== void 0 ? `, up to ${generation.max}` : "";
	return `1 ${generation.resource} per ${describeCounted(generation.per)}${cap}`;
}
/** What the card is worth if its owner spends it now, and the rule behind the number. */
function liveResourceNote(state, instanceId, card, deps) {
	const generation = handGenerationOf(card, deps);
	const clause = perCardClause(generation);
	const owner = getInstance(state, instanceId)?.ownerId;
	if (!clause || !owner || typeof generation !== "object" || !("kind" in generation) || generation.kind !== "perCard") return null;
	return `Worth ${handCardResources(state, deps, instanceId, owner, null)[generation.resource]} ${generation.resource} right now: ${clause}. It can pay any cost.`;
}
/** The hero name a player's identity goes by on the table, or null if it cannot be read. */
function identityNameOf(state, playerId) {
	const identity = state.players.find((player) => player.playerId === playerId)?.identity;
	const card = identity ? cardOf(state, identity.instanceId) : void 0;
	return card?.type === "hero_identity" ? qualifiedHeroName(card, card.hero.faceName) : null;
}
/**
* A resource ability's generation spec in plain words: a fixed amount ("1 physical"), a per-count amount ("1 physical
* for each tough status card on Colossus (now: 2)"), a per-card one, and any other shape as "resources (now: ...)".
* `now` is the engine's own reading of what it would generate this moment, `pool` the same as numbers.
*/
function describeGeneration(generation, now, pool, identityName = null) {
	if (generation === void 0 || typeof generation === "number" || !("kind" in generation)) return now;
	if (generation.kind === "perCard") return `${perCardClause(generation)} (now: ${now})`;
	if (generation.kind === "amount" && generation.amount.kind === "statusCount") {
		const of = generation.amount.of;
		const holder = (of.kind === "identityOf" ? identityName ?? void 0 : of.kind === "each" ? of.query.name : void 0) ?? (of.kind === "host" ? "the card it is attached to" : "this card");
		return `1 ${generation.resource} for each ${generation.amount.status} status card on ${holder} (now: ${pool[generation.resource] ?? 0})`;
	}
	if (generation.kind === "amount" && generation.amount.kind === "const") return `${generation.amount.value} ${generation.resource}`;
	return `resources (now: ${now})`;
}
/**
* For a card in play with a resource ability the player can use while paying (Titanium Muscles: "Hero Resource:
* Exhaust this card -> generate a [physical] resource for each tough status card on Colossus"): says so plainly, with
* what it would generate right now, and, while a payment is open and could spend it, that it is available. Read from
* the registry's own ability definitions (`trigger.kind === "resource"`), never from card names. Null for every card
* with no such ability, and for any card not in play.
*/
function resourceAbilityNote(state, instanceId, deps, payment) {
	if (!cardsInPlay(state).includes(instanceId)) return null;
	const instance = getInstance(state, instanceId);
	const controller = controllerOf(state, instanceId);
	if (!instance || !controller) return null;
	for (const ref of activeAbilityRefs(state, instanceId, deps)) {
		const definition = deps.abilities[ref.id];
		const trigger = definition?.trigger;
		if (!definition || trigger?.kind !== "resource") continue;
		const pool = generatedResources(state, definition.generates, null, {
			deps,
			sourceId: instanceId,
			playerId: controller
		});
		const parts = [
			"physical",
			"mental",
			"energy",
			"wild"
		].filter((type) => pool[type] > 0).map((type) => `${pool[type]} ${type}`);
		const now = parts.length > 0 ? parts.join(" and ") : "nothing";
		const generates = describeGeneration(definition.generates, now, pool, identityNameOf(state, controller));
		const form = "form" in trigger && trigger.form ? ` in ${trigger.form === "alterEgo" ? "alter-ego" : "hero"} form` : "";
		const exhaust = definition.cost?.exhaustSelf === true;
		let text = `Can be used as a resource${form} while you pay for a card: ${exhaust ? "exhaust it to generate" : "generates"} ${generates}.`;
		const limit = definition.generatesFor ? resourceLimitOf(rulesTextOf(state, instanceId)) : null;
		if (limit) text += ` It pays only for ${limit}${aspectClause(limit)}.`;
		if (exhaust && instance.exhausted) text += " It is exhausted right now, so it has to ready first.";
		else if (payment !== null && payment.spendableInstanceIds.has(instanceId)) text += " Available right now: tap it in the payment row.";
		else if (payment?.notForInstanceIds?.has(instanceId) && payment.subjectInstanceId !== null) text += ` It can't pay for ${cardName(state, payment.subjectInstanceId)}.`;
		return text;
	}
	return null;
}
/** For "an aspect card": what one is, since a hero's own cards mostly aren't (RRG 1.8 "Aspect Card", p. 8). */
var aspectClause = (limit) => /\baspect card\b/i.test(limit) ? ", one that shows an aspect such as Aggression or Justice; a hero's own card counts only if it shows one too" : "";
var rulesTextOf = (state, instanceId) => {
	const card = cardOf(state, instanceId);
	return card && "text" in card ? card.text.current : "";
};
/**
* For a card in its owner's hand: each of their resources in play that could pay right now but pays only for another
* kind of card (Finesse, "for an aspect card", with a hero card that shows no aspect), named with the reason. The
* engine decides which (`resourcesNotFor`); this only words it (issue #292). Null when there is none.
*/
function notForNote(state, instanceId, deps) {
	const at = locateCard(state, instanceId);
	if (at?.kind !== "hand") return null;
	const blocked = resourcesNotFor(state, deps, at.playerId, instanceId);
	if (blocked.length === 0) return null;
	return blocked.map(({ instanceId: id }) => {
		const limit = resourceLimitOf(rulesTextOf(state, id));
		const why = limit ? `it pays only for ${limit}${/\baspect card\b/i.test(limit) ? ", and this card shows no aspect" : ""}` : "it pays only for another kind of card";
		return `${cardName(state, id)} can't help pay for this card: ${why}.`;
	}).join(" ");
}
/**
* What Inspect says of a card whose text has a "Forced Action": that it must be used, and whether it is owed right now
* (the engine lists it usable, `owedForcedActions`) or only each turn it can be. Null for every other card.
*/
function forcedNoteOf(state, instanceId, legal, deps) {
	if (!cardsInPlay(state).includes(instanceId) || forcedAbilitiesOf(state, instanceId, deps).length === 0) return null;
	return owedForcedActions(legal, deps).some((action) => action.instanceId === instanceId) ? "Forced Action: you must use it before your turn ends. End Turn waits for it." : "Forced Action: you must use it during your turn if you are able.";
}
/** Every action ability `legalActions` currently lists for this card, named and priced. */
function usableAbilitiesOf(state, instanceId, legal, deps) {
	if (!legal) return [];
	return abilityActionsFor(legal, instanceId).map((entry) => ({
		abilityId: entry.action.abilityId,
		label: abilityLabelOf(state, instanceId, entry.action.abilityId, deps),
		needsPayment: entry.needsPayment
	}));
}
/**
* The Action abilities that play this card from the top of its separate deck, offered on that card: Daredevil's
* Superhuman Senses (60001a, "Play the top card of the Sense deck as if it were in your hand (paying its cost).") is
* printed on the identity, but the player reaches for the Sense deck's top card to play it, and tapping it used to open
* a sheet with no way to (reported from play, #782). Only abilities the engine lists as legal right now become buttons,
* each used on the card that has it, so payment and the host choice run exactly as from the identity. One the engine
* refuses (the top card costs more than the hero can pay), or one printed on the hero face while the alter ego is up,
* gives the sheet its reason instead of a silent card.
* Only an ability's top-level effects are read: a "play the top card" nested in a branch is not found.
*/
function deckTopPlaysOf(state, instanceId, legal, perspectiveId, deps) {
	const none = {
		plays: [],
		status: null
	};
	const instance = getInstance(state, instanceId);
	if (!legal || legal.kind !== "turn" && legal.kind !== "notYourTurn") return none;
	if (!instance || instance.home.kind !== "separateDeck" || instance.ownerId !== perspectiveId) return none;
	const deckName = instance.home.name;
	const player = state.players.find((p) => p.playerId === perspectiveId);
	if (player?.separateDecks[deckName]?.deck[0] !== instanceId) return none;
	const playsTop = (action) => action.kind === "useAbility" && (deps.abilities[action.abilityId]?.effects ?? []).some((effect) => effect.kind === "playFromHand" && typeof effect.from === "object" && "separateDeck" in effect.from && effect.from.separateDeck === deckName && effect.from.position === "top");
	const names = [];
	const plays = legal.legal.flatMap((entry) => {
		if (!playsTop(entry.action)) return [];
		const { instanceId: source, abilityId } = entry.action;
		const name = abilityLabelOf(state, source, abilityId, deps);
		names.push(name);
		return [{
			abilityId,
			label: `Play it (${name})`,
			needsPayment: entry.needsPayment,
			sourceInstanceId: source
		}];
	});
	if (plays.length > 0) return {
		plays,
		status: {
			playable: true,
			message: `Playable from the top of the deck: ${names.join(", ")}.`,
			targets: []
		}
	};
	const refused = legal.illegal.find((entry) => playsTop(entry.action));
	if (refused && refused.action.kind === "useAbility") return {
		plays: [],
		status: {
			playable: false,
			message: `${abilityLabelOf(state, refused.action.instanceId, refused.action.abilityId, deps)}: ${refused.message}`,
			targets: []
		}
	};
	const identity = player ? cardOf(state, player.identity.instanceId) : void 0;
	if (player?.identity.form !== "alterEgo" || identity?.type !== "hero_identity") return none;
	const heroRef = identity.hero.abilities.find((ref) => playsTop({
		kind: "useAbility",
		instanceId: player.identity.instanceId,
		abilityId: ref.id
	}));
	if (!heroRef) return none;
	return {
		plays: [],
		status: {
			playable: false,
			message: `${heroRef.label ? `${identity.name}'s ${heroRef.label}` : `${identity.name}'s Action`} plays this card from the hero side: flip to ${identity.name} to play it.`,
			targets: []
		}
	};
}
/**
* The hero face a `CardFace` names: `card.hero` for `{ kind: "hero" }` or anything else, or `additionalHeroForms[i
* - 1]` for `{ kind: "heroForm", index: i }` — Spectrum's energy/density/mass forms and Ant-Man/Wasp's Giant form
* (docs/phase7-wave2.md §3.2, docs/phase7-wave4.md §5). Falls back to `card.hero` for an out-of-range index rather
* than throwing, the same defensive default `art-source.ts`'s own `localRefFor`/`imageRefFor` use.
*/
function heroFaceOf(card, face) {
	if (face.kind === "heroForm") return card.additionalHeroForms?.[face.index - 1] ?? card.hero;
	return card.hero;
}
/** Every card kind's text, since the schema keeps it in a different place per kind. */
function textOf(card, face = { kind: "front" }) {
	if (face.kind === "flipSide" && "flipSide" in card && card.flipSide) return card.flipSide.text;
	if ("text" in card) return card.text;
	if (card.type === "hero_identity") return face.kind === "alterEgo" ? card.alterEgo.text : heroFaceOf(card, face).text;
	if (card.type === "villain") {
		const side = face.kind === "villainStage" ? card.sides[face.sideIndex] ?? card.sides[0] : card.sides[0];
		return (face.kind === "villainStage" ? side.stages[face.stageIndex] ?? side.stages[0] : side.stages[0]).text;
	}
	if (card.type === "main_scheme") {
		const stage = face.kind === "mainSchemeStage" ? card.stages[face.stageIndex] ?? card.stages[0] : card.stages[0];
		return face.kind === "mainSchemeStage" && face.side === "A" ? stage.aSide.text : stage.text;
	}
	return {
		printed: "",
		current: ""
	};
}
/** The keywords printed on one face, without a game to ask about granted ones. */
function printedKeywordsOf(card, face) {
	if (face.kind === "flipSide" && "flipSide" in card && card.flipSide) return card.flipSide.keywords;
	if (card.type === "hero_identity") return face.kind === "alterEgo" ? card.alterEgo.keywords : heroFaceOf(card, face).keywords;
	if (card.type === "villain") {
		const side = face.kind === "villainStage" ? card.sides[face.sideIndex] ?? card.sides[0] : card.sides[0];
		return (face.kind === "villainStage" ? side.stages[face.stageIndex] ?? side.stages[0] : side.stages[0]).keywords;
	}
	if (card.type === "main_scheme") return (face.kind === "mainSchemeStage" ? card.stages[face.stageIndex] ?? card.stages[0] : card.stages[0]).keywords;
	return "keywords" in card ? card.keywords : [];
}
/** The traits printed on one face. A hero's two sides do not share them. */
function printedTraitsOf(card, face) {
	if (face.kind === "flipSide" && "flipSide" in card && card.flipSide) return card.flipSide.traits;
	if (card.type === "hero_identity") return face.kind === "alterEgo" ? card.alterEgo.traits : heroFaceOf(card, face).traits;
	if (card.type === "villain") {
		const side = face.kind === "villainStage" ? card.sides[face.sideIndex] ?? card.sides[0] : card.sides[0];
		return (face.kind === "villainStage" ? side.stages[face.stageIndex] ?? side.stages[0] : side.stages[0]).traits;
	}
	return "traits" in card ? card.traits : [];
}
/**
* The sheet for a card with no game behind it — the Title screen's scenario and
* hero pickers, where nothing has been dealt yet.
*
* Everything that comes from `@mc/content` is here; everything that needs a
* game is empty, because there is no honest value for it. No live stats: the
* scan prints them, and inventing a number for a card that isn't in play would
* be the client stating a rule.
*/
/**
* The sheet for a printed rules card with no card record (`Scenario.referenceCards`: Shatter the Illusion): its title,
* its printed text and its scan, and nothing a card in a game would say.
*/
function referenceInspectModel(reference) {
	return {
		...cardInspectModel(void 0, { kind: "front" }),
		name: reference.title,
		typeLine: "Rules card",
		rulesText: reference.text,
		art: reference.art,
		footerLeft: "Trickster Takeover",
		footerRight: "Reference"
	};
}
/**
* A printed card's sheet with no game behind it. `blind` (`blindRevealOf`, a Civil War scenario played blind) hides a main
* scheme stage 2 or later until the game has advanced to it; the sheet of a live instance never needs it, because the
* stage on the table has been reached.
*/
function cardInspectModel(card, face, blind = null) {
	const model = printedInspectModel(card, face);
	if (!blind || blind.stage2Reached || card?.type !== "main_scheme" || face.kind !== "mainSchemeStage") return model;
	const stage = card.stages[face.stageIndex];
	return stage && stage.stageNumber >= 2 ? maskedStageInspect(model) : model;
}
function printedInspectModel(card, face) {
	if (!card) return {
		instanceId: "",
		name: "Unknown card",
		typeLine: "",
		cost: null,
		perPlayerCost: null,
		currentCost: null,
		priceNote: null,
		resourceNote: null,
		rulesText: "",
		printedText: null,
		flavor: null,
		resourceIcons: [],
		stats: [],
		keywords: [],
		keywordChips: [],
		traits: [],
		art: null,
		footerLeft: "",
		footerRight: "",
		status: {
			playable: null,
			message: "",
			targets: []
		},
		abilities: [],
		hidden: false,
		timing: [],
		keywordDefinitions: [],
		history: [],
		damageNote: null,
		threatNote: null,
		counterNote: null,
		hitPointFloorNote: null,
		resourceIconNote: null,
		areaNotes: [],
		attackBarNote: null,
		attached: null,
		canPayAsResource: false,
		howItWorks: null,
		campaignNotice: null,
		teamUpNotice: null
	};
	const text = textOf(card, face);
	const keywordChips = printedKeywordsOf(card, face).map((keyword) => ({
		text: keywordLabel(keyword),
		glossaryId: glossaryIdOfKeyword(keyword)
	}));
	return localizedSheet({
		instanceId: "",
		name: faceNameOf(card, face),
		typeLine: typeLineOf(card, face),
		cost: "cost" in card && typeof card.cost === "number" ? card.cost : null,
		perPlayerCost: perPlayerCostOf(null, card),
		currentCost: "cost" in card && typeof card.cost === "number" ? card.cost : null,
		priceNote: null,
		resourceNote: null,
		rulesText: cardTextDisplay(balancedTextOf(artFor(card, face)) ?? text.current),
		printedText: balancedTextOf(artFor(card, face)) === null && text.printed && text.printed !== text.current ? text.printed : null,
		flavor: flavorOf(card, face),
		resourceIcons: resourceIconList(printedResources(card, face.kind === "flipSide")),
		stats: [],
		keywords: keywordChips.map((chip) => chip.text),
		keywordChips,
		traits: printedTraitsOf(card, face),
		art: artFor(card, face),
		footerLeft: footerLeftOf(card, face),
		footerRight: [card.unique ? "Unique" : null, `×${card.quantityInSet} in set`].filter(Boolean).join(" · "),
		status: {
			playable: null,
			message: "",
			targets: []
		},
		abilities: [],
		hidden: false,
		timing: [],
		keywordDefinitions: printedKeywordDefinitions(card, face),
		history: [],
		damageNote: null,
		threatNote: null,
		counterNote: null,
		hitPointFloorNote: null,
		resourceIconNote: null,
		areaNotes: [],
		attackBarNote: null,
		attached: null,
		canPayAsResource: false,
		howItWorks: howThisWorksFor(card),
		campaignNotice: campaignNoticeFor(text.current),
		teamUpNotice: teamUpNoticeFor(null, card, null, [])
	}, card, face);
}
/**
* The sheet in the card language (issue #391): the face's name, rules text and flavor text from MarvelCDB's Spanish site
* where it has them, the English everywhere else. The name is swapped only where the sheet prints the face's own printed
* name (a qualifier such as "(Peter Parker)" stays). A Balanced scan keeps its own written text, and so does a face
* with errata (below). Display only: the notes above were worked out from the English data.
*/
function localizedSheet(sheet, card, face) {
	const lang = artLanguageNow();
	const stem = printedFaceCodeOf(card, face);
	if (stem === null) return sheet;
	const codes = [.../* @__PURE__ */ new Set([
		stem,
		stem.replace(/a$/, ""),
		card.id
	])];
	const printing = textOf(card, face);
	const englishFlavor = flavorOf(card, face);
	const ownFace = (entry) => entry.e !== void 0 ? entry.e === textFingerprint(printing.printed || printing.current) : entry.g !== void 0 && englishFlavor !== null && entry.g === textFingerprint(englishFlavor);
	const entries = codes.map((code) => localizedFaceOf(code, lang));
	const matched = entries.find((entry) => entry !== null && ownFace(entry)) ?? null;
	const named = matched ?? entries[0] ?? entries[1] ?? null;
	if (!named) return sheet;
	const english = printedFaceNameOf(card, face);
	const errata = printing.printed !== "" && printing.printed !== printing.current;
	const text = matched?.t !== void 0 && !errata && balancedTextOf(artFor(card, face)) === null ? matched.t : null;
	return {
		...sheet,
		name: named.n !== void 0 && sheet.name.startsWith(english) ? named.n + sheet.name.slice(english.length) : sheet.name,
		...text === null ? {} : {
			rulesText: lang === "es" ? cardTextDisplayEs(text) : text,
			printedText: null
		},
		...matched?.f === void 0 ? {} : { flavor: matched.f }
	};
}
/** The name printed on this face, unqualified. */
function printedFaceNameOf(card, face) {
	if (face.kind === "flipSide" && "flipSide" in card && card.flipSide) return card.flipSide.name;
	if (card.type !== "hero_identity") return card.name;
	return face.kind === "alterEgo" ? card.alterEgo.faceName : heroFaceOf(card, face).faceName;
}
/** `keywordDefinitionsFor`'s no-game equivalent: the glossary entry for every keyword printed on this face. */
function printedKeywordDefinitions(card, face) {
	const seen = /* @__PURE__ */ new Set();
	const entries = [];
	for (const keyword of printedKeywordsOf(card, face)) {
		const name = keywordNameOf(keyword);
		if (name === null || seen.has(name)) continue;
		seen.add(name);
		const entry = glossaryEntry(name);
		if (!entry) continue;
		const words = glossaryWordsOf(entry);
		entries.push({
			label: words.name,
			definition: words.definition,
			citeLabel: citeLabelOf(entry.sources)
		});
	}
	return entries;
}
/** A hero identity names its two sides differently; everything else has one name. */
/**
* "CW · 141A/141B". A main scheme that carries several stages (the Civil War ones interleave theirs: 141A/141B,
* 142A/142B, 172A/172B, ...) prints one A/B pair per stage, so the footer names only the inspected stage's own pair
* instead of the whole run, which overprinted the footer's other half. Everything else prints the card's number.
*/
/**
* The stats as one line of words ("ATK 2  ·  SCH 1  ·  HP 2/6"), a modified stat saying so ("THW 2 (+1)"): the sheet
* is text, and color alone never carries meaning. Empty for a card with no stats.
*/
function statLineOf(stats) {
	return stats.map((tile) => `${tile.label} ${tile.value}${tile.bonus ? ` (${tile.bonus > 0 ? "+" : "−"}${Math.abs(tile.bonus)})` : ""}`).join("  ·  ");
}
function footerLeftOf(card, face) {
	const set = card.setCode;
	if (card.type === "main_scheme" && face.kind === "mainSchemeStage") {
		const numbers = card.collectorNumber.split("/");
		if (card.stages.length > 1 && numbers.length === card.stages.length * 2) {
			const at = face.stageIndex * 2;
			return `${set} · ${numbers[at]}/${numbers[at + 1]}`;
		}
	}
	return `${set} · ${card.collectorNumber}`;
}
function faceNameOf(card, face) {
	if (face.kind === "flipSide" && "flipSide" in card && card.flipSide) return card.flipSide.name;
	if (card.type !== "hero_identity") return card.name;
	return face.kind === "alterEgo" ? card.alterEgo.faceName : qualifiedHeroName(card, heroFaceOf(card, face).faceName);
}
function flavorOf(card, face) {
	if (card.type === "hero_identity") return (face.kind === "alterEgo" ? card.alterEgo.flavor : heroFaceOf(card, face).flavor) ?? null;
	return "flavor" in card && card.flavor ? card.flavor : null;
}
/** The printed wording, only when it differs from what the game plays by. */
function errataDiff(card, face = { kind: "front" }) {
	const text = textOf(card, face);
	return text.printed && text.printed !== text.current ? text.printed : null;
}
/** "Weather deck" and how many cards it holds, for a card sitting in a facedown deck; null anywhere else. */
function facedownPileOf(state, instanceId) {
	const where = locateCard(state, instanceId);
	if (!where) return null;
	const named = (name) => /\bdeck$/i.test(name) ? name : `${name} deck`;
	switch (where.kind) {
		case "encounterDeck": return {
			name: "Encounter deck",
			count: state.encounterDecks[where.deckId]?.deck.length ?? 0
		};
		case "scenarioDeck": return {
			name: named(where.name),
			count: state.scenarioDecks[where.name]?.deck.length ?? 0
		};
		case "separateDeck": {
			const player = state.players.find((seat) => seat.playerId === where.playerId);
			return {
				name: named(where.name),
				count: player?.separateDecks[where.name]?.deck.length ?? 0
			};
		}
		case "deck": return {
			name: "Deck",
			count: state.players.find((seat) => seat.playerId === where.playerId)?.deck.length ?? 0
		};
		default: return null;
	}
}
function typeLineOf(card, face = { kind: "front" }) {
	if (card.type === "hero_identity") {
		const side = face.kind === "alterEgo" ? card.alterEgo : face.kind === "heroForm" ? card.additionalHeroForms?.[face.index - 1] ?? card.hero : card.hero;
		return [face.kind === "alterEgo" ? "alter-ego" : "hero", ...side.traits.slice(0, 2)].join(" · ").toUpperCase();
	}
	const parts = [card.type === "villain" ? foeWord(card, { lower: true }) : card.type.replace(/_/g, " ")];
	if (face.kind === "flipSide" && "flipSide" in card && card.flipSide) parts.push(...card.flipSide.traits.slice(0, 2));
	else if ("traits" in card) parts.push(...card.traits.slice(0, 2));
	if ("aspect" in card && typeof card.aspect === "string" && !card.aspect.startsWith("hero:")) parts.push(aspectName(card.aspect));
	return parts.join(" · ").toUpperCase();
}
/**
* "Right now", straight off `legalActions`. Nothing here decides legality: it
* finds this card among the actions the engine already ruled on and repeats
* what the engine said.
*/
function statusOf(state, instanceId, legal, perspectiveId, payment, deps) {
	if (!legal || legal.kind !== "turn" && legal.kind !== "notYourTurn") return {
		playable: null,
		message: legal?.kind === "choice" ? "A decision is open — answer it first." : "",
		targets: []
	};
	const owned = state.players.find((player) => player.playerId === perspectiveId)?.hand.includes(instanceId) ?? false;
	const playable = legal.legal.find((entry) => (entry.action.kind === "playCard" || entry.action.kind === "useAbility") && entry.action.instanceId === instanceId);
	if (playable) return {
		playable: true,
		message: paymentMessage(payment, instanceId) ?? (playable.needsPayment ? "Playable — you can afford it." : "Playable."),
		targets: playable.targets.map((target) => cardName(state, target))
	};
	const illegal = legal.illegal.find((entry) => (entry.action.kind === "playCard" || entry.action.kind === "useAbility") && entry.action.instanceId === instanceId);
	if (illegal) {
		const missing = illegal.action.kind === "useAbility" && /no valid target/i.test(illegal.message) ? targetRefusalReason(state, instanceId, perspectiveId, illegal.action.abilityId, deps) : null;
		return {
			playable: false,
			message: missing ? `${illegal.message}: ${missing}` : teamUpWhyNot(state, instanceId, illegal.message),
			targets: []
		};
	}
	const aimedAt = legal.legal.filter((entry) => entry.targets.includes(instanceId));
	if (aimedAt.length > 0) return {
		playable: null,
		message: `A legal target for: ${[...new Set(aimedAt.map((entry) => TARGET_FOR_WORD[entry.action.kind] ?? entry.action.kind))].join(", ")}.`,
		targets: []
	};
	const refused = [...legal.legal, ...legal.illegal].flatMap((entry) => entry.blockedTargets.map((target) => ({
		entry,
		target
	}))).find(({ target }) => target.instanceId === instanceId);
	if (refused) {
		const { entry, target } = refused;
		return {
			playable: false,
			message: entry.action.kind === "basicAttack" ? attackRefusalWording(state, deps, entry.action.instanceId, target.message, target.instanceId) : target.message,
			targets: []
		};
	}
	const idle = idleTriggerNotes(state, instanceId, deps);
	if (idle.length > 0) return {
		playable: null,
		message: `${idle.join(". ")}.`,
		targets: []
	};
	return {
		playable: owned ? false : null,
		message: "",
		targets: []
	};
}
/** The engine's action kinds that take a target, as the table says them. */
var TARGET_FOR_WORD = {
	basicAttack: "an attack",
	basicThwart: "a thwart",
	playCard: "a card you can play",
	useAbility: "an ability"
};
/** "Cost 3 — you have 2 resources committed, 1 short." — null unless `payment` is open for this exact instance. */
function paymentMessage(payment, instanceId) {
	if (!payment || payment.subjectInstanceId !== instanceId) return null;
	const short = payment.required - payment.paid;
	const committed = `${payment.paid} resource${payment.paid === 1 ? "" : "s"} committed`;
	return `Playable. Cost ${payment.required} — you have ${committed}${short > 0 ? `, ${short} short` : ", enough"}.`;
}
/**
* The glossary entry for one printed ability header on this card ("Hero Action", "Forced Interrupt", "Setup",
* "Boost"…), mapped structurally from the ability's own `AbilityTriggerSpec` — never a hand-picked label.
*
* Most trigger kinds have **no** matching entry: `@mc/content`'s glossary (`schema/glossary.ts`, S6) only covers
* keywords and the three status cards, not ability-timing headers — there is no RRG glossary term titled "Hero
* Action" or "Interrupt" for it to cite. Only two trigger kinds resolve to a real entry today: `setup` (the
* glossary's own "Setup" term) and `boost` (`view/rules-reference.ts`'s client-side "Facedown boost card" entry,
* which is the RRG's actual "Boost, Boost Icon" glossary term, p. 11 — `@mc/content` can't own it itself, since
* it's runtime instance state, not schema data; see that module's header). Every other kind (`action`, `resource`,
* `interrupt`, `response`, `whenRevealed`, `whenDefeated`, `whenCompleted`, `special`, `stateCheck`, `constant`)
* returns nothing here — not a made-up paraphrase — per this task's own instruction not to write rules prose for a
* kind the glossary doesn't cover. A future content pass that adds those RRG terms to the glossary would only need
* to widen `TRIGGER_GLOSSARY_ID` below; nothing here would need to change shape.
*/
var TRIGGER_GLOSSARY_ID = {
	setup: "setup",
	boost: "facedownBoostCard"
};
/**
* "Hero Action", "Forced Interrupt", "When Revealed" — the structural name of one ability header, from its trigger
* spec alone. Exported for `view/choice-source-panel.ts`, which needs the same header on a choice's own source card
* ("Response — Backflip") and would otherwise be re-deriving it from `AbilityTriggerSpec` a second time.
*/
function triggerLabel(trigger) {
	const form = "form" in trigger && trigger.form ? trigger.form === "hero" ? "Hero " : "Alter-Ego " : "";
	switch (trigger.kind) {
		case "action": return `${form}Action`;
		case "resource": return `${form}Resource`;
		case "interrupt": return `${form}${trigger.forced ? "Forced Interrupt" : "Interrupt"}`;
		case "response": return `${form}${trigger.forced ? "Forced Response" : "Response"}`;
		case "whenRevealed": return "When Revealed";
		case "whenDefeated": return "When Defeated";
		case "whenCompleted": return "When Completed";
		case "boost": return "Boost";
		case "setup": return "Setup";
		case "special": return "Special";
		case "preparation": return "Preparation";
		case "cannotAttach": return "Attach To";
		case "stateCheck": return "Forced";
		case "constant": return "Constant";
	}
}
/** Every ability header on this card that maps to a real glossary entry — see `TRIGGER_GLOSSARY_ID`'s own comment. */
function timingEntriesFor(state, instanceId, deps) {
	const glossary = everyGlossaryEntry();
	const seen = /* @__PURE__ */ new Set();
	const entries = [];
	for (const ref of activeAbilityRefs(state, instanceId)) {
		const trigger = deps.abilities[ref.id]?.trigger;
		if (!trigger) continue;
		const glossaryId = TRIGGER_GLOSSARY_ID[trigger.kind];
		if (!glossaryId || seen.has(glossaryId)) continue;
		seen.add(glossaryId);
		const entry = glossary.find((candidate) => candidate.id === glossaryId);
		if (!entry) continue;
		entries.push({
			label: triggerLabel(trigger),
			definition: entry.definition,
			citeLabel: entry.citeLabel
		});
	}
	return entries;
}
/** Every keyword this card prints, with the glossary's own definition — for the Inspect sheet's "keywords" box. */
function keywordDefinitionsFor(state, instanceId, deps) {
	const seen = /* @__PURE__ */ new Set();
	const entries = [];
	for (const keyword of keywordsOf(state, instanceId, deps)) {
		const name = keywordNameOf(keyword);
		if (name === null || seen.has(name)) continue;
		seen.add(name);
		const entry = glossaryEntry(name);
		if (!entry) continue;
		const words = glossaryWordsOf(entry);
		entries.push({
			label: words.name,
			definition: words.definition,
			citeLabel: citeLabelOf(entry.sources)
		});
	}
	return entries;
}
/** The removal cost of an attachment in words ("To remove: spend 2 physical, exhaust your identity"), the icons' twin. */
function removalNotes(state, deps, id) {
	const cost = removalCostOf(state, deps, id);
	return cost ? [`To ${removalCostText(cost)}`] : [];
}
/** The glossary id of a keyword chip, or null; bad pack data (a bare string, #943) reads as its name. */
function glossaryIdOfKeyword(keyword) {
	const name = keywordNameOf(keyword);
	return name !== null && glossaryEntry(name) ? name : null;
}
export { triggerLabel as a, emptyCardHistoryLog as c, attackRefusalWording as d, withAttackBarWording as f, statLineOf as i, FORCED_ACTION_CODE as l, inspectModel as n, tuckedSiblings as o, referenceInspectModel as r, appendCardHistory as s, cardInspectModel as t, withForcedActions as u };
