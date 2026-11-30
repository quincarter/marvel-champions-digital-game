import { a as issueStoryFor, i as issueNumberOf } from "./story-BYbBQe1z.js";
import { c as campaignDossierPool, i as idWords, n as sideSchemeTableOf, r as hiddenEvidenceEnvelope, u as poolFieldsOf } from "./campaign-side-scheme-model-BrrmaIUv.js";
import { Dt as renderLogValue, Et as campaignLogSheet, Ut as seatDeckSizeSplit } from "./session-DZB5jeGQ.js";
import { r as missionTableOf } from "./campaign-mission-model-DnrpSMmT.js";
import { a as fieldIdWords, c as pluralizeFieldWord, i as deltaWords, n as PLURALIZED_FIELDS, s as lostAtNodeIdOf, t as FIELD_SHORT_LABEL } from "./campaign-run-model-Y4qcSKAv.js";
import { i as unlistedFieldIds, r as resolvedWritesOf } from "./campaign-log-deltas-B__wm1wm.js";
import { t as plainWriteRows } from "./campaign-write-words-CVaQIROA.js";
import { n as heroFaceDisplayName } from "./hero-names-Ca-JpI-O.js";
// src/view/campaign-dossier-model.ts
/** A field's short word if one is known, else the printed sheet label, lowercased so it reads mid-sentence. */
function fieldLabelOf(definition) {
	const byId = new Map(definition.logFields.map((field) => [field.id, field.label]));
	return (fieldId) => FIELD_SHORT_LABEL[fieldId] ?? byId.get(fieldId)?.toLowerCase() ?? fieldIdWords(fieldId);
}
function opWritesField(op, fieldId) {
	switch (op.kind) {
		case "setField":
		case "addToField":
		case "appendToList":
		case "strike":
		case "clearField": return op.field === fieldId;
		case "forEachSeat": return op.ops.some((inner) => opWritesField(inner, fieldId));
		case "if": return op.then.some((inner) => opWritesField(inner, fieldId)) || (op.else?.some((inner) => opWritesField(inner, fieldId)) ?? false);
		default: return false;
	}
}
function stepWritesField(step, fieldId) {
	if (step.kind === "record") return step.writes.some((write) => write.field === fieldId);
	if (step.kind === "betweenGames") return step.ops.some((op) => opWritesField(op, fieldId));
	return false;
}
/** The first node (in printed order) whose setup/victory/defeat instructions write `fieldId`, or null. */
function nodeWritingField(definition, fieldId) {
	for (const node of definition.graph.nodes) if ([
		...node.setup,
		...node.victory,
		...node.defeat ?? []
	].some((instruction) => stepWritesField(instruction.step, fieldId))) return node;
	return null;
}
/**
* Every node (in printed order) whose setup/victory/defeat instructions write `fieldId` — `nodeWritingField`
* generalized to every occurrence, not just the first. Used by `campaign-frozen-deck-model.ts` to find every issue
* a Wallet's card-list field (`walletFieldsOf`'s `cardListField`) is written by, i.e. every issue The Market opens.
*/
function nodesWritingField(definition, fieldId) {
	return definition.graph.nodes.filter((node) => {
		return [
			...node.setup,
			...node.victory,
			...node.defeat ?? []
		].some((instruction) => stepWritesField(instruction.step, fieldId));
	});
}
/** Whether `op` (recursively) calls `setGrantFace` on the card currently held by log field `fieldId`. */
function opFlipsFieldFace(op, fieldId) {
	if (op.kind === "setGrantFace") return op.card.kind === "field" && op.card.field === fieldId;
	if (op.kind === "forEachSeat") return op.ops.some((inner) => opFlipsFieldFace(inner, fieldId));
	if (op.kind === "if") return op.then.some((inner) => opFlipsFieldFace(inner, fieldId)) || (op.else?.some((inner) => opFlipsFieldFace(inner, fieldId)) ?? false);
	return false;
}
/**
* The first node whose instructions flip the card recorded in log field `fieldId` to a new face with
* `setGrantFace` (MC10 p. 12's Improved side). `fieldId` is the `cardRef` field this grant is tracked under
* (e.g. `basicUpgrade`), not the card itself — `setGrantFace`'s target is a field reference, never a literal card.
*/
function nodeImprovingField(definition, fieldId) {
	for (const node of definition.graph.nodes) for (const instruction of [
		...node.setup,
		...node.victory,
		...node.defeat ?? []
	]) {
		const step = instruction.step;
		if (step.kind === "betweenGames" && step.ops.some((op) => opFlipsFieldFace(op, fieldId))) return node;
	}
	return null;
}
function isChoiceField(definition, fieldId) {
	return definition.logFields.find((field) => field.id === fieldId)?.type.kind === "choice";
}
function nodeIndexLabel(definition, node) {
	if (!node) return null;
	const nodeIds = definition.graph.nodes.map((n) => n.id);
	return `#${issueNumberOf(nodeIds, node.id)}`;
}
/** The printed sheet's own per-seat columns this screen surfaces, matching MC10 p. 20's log sheet layout. */
var OVERVIEW_SEAT_FIELD_IDS = [
	"role",
	"techUpgrade",
	"basicUpgrade",
	"obligations",
	"rescuedAllies",
	"recordedCards",
	"overpowering1",
	"overpowering2",
	"remainingHp"
];
/** Short row labels for a seat field whose printed label is a sentence (Shadowland's OVERPOWERING questions, MC65 p. 20). */
var SEAT_FIELD_LABELS = {
	recordedCards: "Recorded cards",
	overpowering1: "OVERPOWERING in #1",
	overpowering2: "OVERPOWERING in #2"
};
var WORLD_FIELD_PRESENTATION = {
	experimental: {
		label: "Stolen weapons",
		when: "Shuffled into every remaining issue.",
		inForce: {
			label: "Weapons",
			note: "in every encounter deck"
		}
	},
	delayCounters: {
		label: "Delay counters",
		when: "Issue #5: added to Red Skull's starting threat.",
		inForce: {
			label: "Delay",
			note: "starting threat, next issue"
		}
	},
	imprisonedAllies: {
		label: "Lost allies",
		when: "Decided in #4."
	},
	hydraPrison: { hidden: true },
	heroForm: { hidden: true },
	healedByObligation: { hidden: true },
	engagedWithEnemy: { hidden: true },
	headhunterDefeated: {
		label: "Headhunter marks",
		when: "Each mark shuffles the ladder's next card into every remaining issue.",
		inForce: true
	},
	collection: { hidden: true },
	collectionCount: {
		label: "Cards in The Collection",
		when: "Removed from the game once 1 or fewer remain per player.",
		inForce: true
	},
	powerStoneControl: {
		label: "Power Stone control",
		when: "Whoever holds it when scenario 5 is lost loses the campaign.",
		inForce: true
	},
	evasionCounters: {
		label: "Evasion counters on Nebula's Ship",
		when: "Fewer counters raise scenario 4's threat.",
		inForce: true
	},
	galacticArtifacts: { hidden: true },
	kreeSupremacyRevealed: { hidden: true },
	secureLandingPadInPlay: { hidden: true },
	saveShawarmaPlaceInPlay: { hidden: true },
	blackSwanDefeated: { hidden: true },
	defensiveProtocolsDefeated: { hidden: true },
	findNornStonesInPlay: { hidden: true },
	infinityStones1BCompleted: { hidden: true },
	avengersTowerDamaged: { hidden: true },
	frightenedPolice: {
		label: "Frightened Police",
		when: "Defeated: role upgrades start #2."
	},
	enemyOfMyEnemy: {
		label: "Enemy of My Enemy",
		when: "Defeated: role upgrades start #3."
	},
	findThePrisoners: {
		label: "Find the Prisoners",
		when: "Defeated: role upgrades start #4."
	},
	surpriseAttack: {
		label: "Surprise Attack",
		when: "Defeated: role upgrades start #5."
	},
	futurePastVictoryDisplay: { hidden: true },
	futurePast: {
		label: "Future Past cards",
		when: "Recorded; shuffled into later encounter decks."
	},
	jubilee: {
		label: "Jubilee",
		when: "Recorded: starts in play each later issue."
	},
	captives: {
		label: "Captives",
		when: "Recorded: each may be shuffled into a deck later."
	},
	heldAllies: {
		label: "Allies struck",
		when: "Held under Find the Prisoners or Rescue Captives; out for good."
	},
	reputation: {
		label: "Reputation",
		when: "Rises after every scenario; each node it crosses adds a reward or a penalty to every scenario after.",
		inForce: {
			label: "Reputation",
			note: "nodes crossed so far"
		}
	},
	reputationSetups: { hidden: true },
	modularSets: {
		label: "Genre sets checked off",
		when: "Not picked again while others remain."
	},
	longshotInPlay: {
		label: "Longshot",
		when: "Was in play when the last issue ended."
	},
	sideSchemes: { hidden: true },
	sideSchemeScenario1: { hidden: true },
	sideSchemeScenario2: { hidden: true },
	sideSchemeScenario3: { hidden: true },
	sideSchemeScenario4: { hidden: true },
	sideSchemeScenario5: { hidden: true },
	environmentsEarned: { hidden: true },
	encounterCards: { hidden: true },
	maraudersDefeated: { hidden: true },
	morlocksSaved: { hidden: true },
	hopeDamage3: { hidden: true },
	hopeDamage4: { hidden: true },
	secrets1: { hidden: true },
	secrets2: { hidden: true },
	secrets3: { hidden: true },
	secrets4: { hidden: true },
	removedVillains: {
		label: "Dark Protégé removed",
		when: "Removed from the campaign; never drawn again."
	},
	minionsAndSideSchemes: {
		label: "Alert Level start",
		when: "Threat placed on Alert Level in scenario #2."
	},
	rescuedCaptives: {
		label: "Rescued Captives",
		when: "Locks taken off the Holding Cell in scenario #3."
	},
	adaptoidEnvironments: {
		label: "Adaptoid environments",
		when: "Come back into play in scenario #5."
	},
	survivingThunderbolts: {
		label: "Surviving Thunderbolts",
		when: "Shuffled into scenario #5's encounter deck."
	},
	evidence: {
		label: "Evidence gained",
		when: "Each card has a Setup in every later scenario."
	},
	missions: { hidden: true },
	overseers: { hidden: true },
	resultLiberate: { hidden: true },
	resultEvacuate: { hidden: true },
	resultSabotage: { hidden: true },
	resultFind: { hidden: true }
};
/**
* MC10 p. 3 vs MC16 p. 4: both print the same "reset and try again with no penalty" retry rule (`LossPolicy`'s own
* doc comment), but a rewind isn't a log field the way every other "In force now" row above is, so it has no field
* id to key its wording off of — this is the one row on that box keyed by `campaignId` instead. A campaign with no
* entry here falls back to the generic printed rule rather than guessing a box-specific phrasing.
*/
var REWIND_NOTE_BY_CAMPAIGN = {
	trors: "free on Standard",
	gmw: "no penalty, any difficulty"
};
function campaignDossierOverview(record, definition, heroNameOf, cardName = (id) => id, cardTypeOf, poolCopy, firstPlayerName) {
	const sheet = campaignLogSheet(definition, record, cardName);
	const poolFieldIds = new Set(poolFieldsOf(definition).map((field) => field.fieldId));
	return {
		seats: sheet.seats.map((seatSheet) => {
			const rows = OVERVIEW_SEAT_FIELD_IDS.filter((id) => seatSheet.fields.some((field) => field.id === id)).map((id) => {
				const row = seatSheet.fields.find((field) => field.id === id);
				const empty = row.rendered === "—" || row.rendered === "(none)";
				const earning = empty ? nodeWritingField(definition, id) : null;
				return {
					label: SEAT_FIELD_LABELS[id] ?? row.label,
					value: isChoiceField(definition, id) && !empty ? idWords(row.rendered) : row.rendered,
					note: earning ? `earned in ${nodeIndexLabel(definition, earning)}` : null,
					empty
				};
			});
			return {
				seatNumber: seatSheet.seatNumber,
				identityCardId: seatSheet.identityCardId,
				heroName: heroNameOf(seatSheet.identityCardId),
				locked: true,
				rows
			};
		}),
		world: sheet.shared.filter((field) => field.rendered !== HIDDEN_PLACEHOLDER).filter((field) => !poolFieldIds.has(field.id)).filter((field) => WORLD_FIELD_PRESENTATION[field.id] === void 0 || !("hidden" in WORLD_FIELD_PRESENTATION[field.id])).map((field) => {
			const presentation = WORLD_FIELD_PRESENTATION[field.id];
			const raw = record.shared[field.id];
			const bigValue = bigValueOf(raw, heroNameOf, cardName);
			return {
				id: field.id,
				bigValue,
				label: presentation && "label" in presentation ? presentation.label : field.label,
				when: [field.id === "removedVillains" && raw?.kind === "cardList" && raw.cardIds.length > 0 ? `Checked off: ${raw.cardIds.map((id) => cardName(id)).join(", ")}.` : "", presentation && "when" in presentation ? presentation.when : ""].filter((part) => part !== "").join(" ")
			};
		}),
		wallets: dossierWallets(record, definition, heroNameOf, cardName),
		bountyLadder: campaignDossierBountyLadder(record, definition, cardName),
		reputationTrack: campaignDossierReputationTrack(record, definition),
		pool: campaignDossierPool(record, definition, cardTypeOf, poolCopy, firstPlayerName),
		hiddenEvidence: hiddenEvidenceEnvelope(record, definition, cardName),
		sideSchemes: sideSchemeTableOf(record, definition, cardName),
		missions: missionTableOf(record, definition)
	};
}
function walletOpsIn(ops) {
	for (const op of ops) if (op.kind === "forEachSeat") {
		const found = walletOpsIn(op.ops);
		if (found) return found;
	} else if (op.kind === "if") {
		const spend = op.then.find((inner) => inner.kind === "spend");
		const append = op.then.find((inner) => inner.kind === "appendToList");
		if (spend?.kind === "spend" && append?.kind === "appendToList") return {
			currencyField: spend.field,
			cardListField: append.field
		};
		const foundThen = walletOpsIn(op.then);
		if (foundThen) return foundThen;
		if (op.else) {
			const foundElse = walletOpsIn(op.else);
			if (foundElse) return foundElse;
		}
	}
	return null;
}
function walletFieldsOf(definition) {
	for (const node of definition.graph.nodes) for (const instruction of [
		...node.setup,
		...node.victory,
		...node.defeat ?? []
	]) {
		const step = instruction.step;
		if (step.kind !== "betweenGames") continue;
		const found = walletOpsIn(step.ops);
		if (found) return found;
	}
	return null;
}
function dossierWallets(record, definition, heroNameOf, cardName) {
	const fields = walletFieldsOf(definition);
	if (!fields) return null;
	const shortLabel = FIELD_SHORT_LABEL[fields.currencyField] ?? fields.currencyField;
	const plural = PLURALIZED_FIELDS.has(fields.currencyField);
	return record.seats.map((seat) => {
		const balance = seat.fields[fields.currencyField];
		const amount = balance?.kind === "number" ? balance.value : 0;
		const word = plural && amount !== 1 ? `${shortLabel}s` : shortLabel;
		const cards = seat.fields[fields.cardListField];
		const cardIds = cards?.kind === "cardList" ? cards.cardIds : [];
		return {
			seatNumber: seat.seatNumber,
			heroName: heroNameOf(seat.identityCardId),
			balanceLabel: `${amount} ${word.toUpperCase()}`,
			cardNames: cardIds.map((id) => cardName(id))
		};
	});
}
function conditionTier(condition, fieldId) {
	if (condition.kind === "campaignLog" && condition.field === fieldId && typeof condition.atLeast === "number") return condition.atLeast;
	return null;
}
function encounterSetAsidePrintedId(selector) {
	if (!selector || typeof selector !== "object") return null;
	const candidate = selector;
	if (candidate.kind !== "encounterSetAside") return null;
	const printedId = candidate.filter?.printedId;
	return typeof printedId === "string" ? printedId : null;
}
/** Every card an `ifThen(campaignLogAtLeast(fieldId, tier), moveCards(encounterSetAside({printedId}), …))` reveals. */
function ladderCardsIn(effects, fieldId) {
	const found = [];
	for (const effect of effects) {
		if (effect.kind !== "if") continue;
		const tier = conditionTier(effect.condition, fieldId);
		if (tier === null) continue;
		for (const inner of effect.then) {
			if (inner.kind !== "moveCards") continue;
			const printedId = encounterSetAsidePrintedId(inner.cards);
			if (printedId) found.push({
				tier,
				cardId: printedId
			});
		}
	}
	return found;
}
/**
* Every rung this campaign's setup instructions ever reveal for shared number field `fieldId`, tier order,
* deduplicated by card id (every later scenario's setup repeats the same `ifThen` for rungs it also unlocks).
* `unlocked` compares each rung's tier against `currentMarks` (the field's live value).
*/
function bountyLadderRungs(definition, fieldId, currentMarks, cardName = (id) => id) {
	const byCardId = /* @__PURE__ */ new Map();
	for (const node of definition.graph.nodes) for (const instruction of [
		...node.setup,
		...node.victory,
		...node.defeat ?? []
	]) {
		const step = instruction.step;
		if (step.kind !== "inGame") continue;
		for (const found of ladderCardsIn(step.effects, fieldId)) if (!byCardId.has(found.cardId)) byCardId.set(found.cardId, {
			tier: found.tier,
			nodeId: node.id
		});
	}
	const nodeIds = definition.graph.nodes.map((node) => node.id);
	return [...byCardId.entries()].sort(([, a], [, b]) => a.tier - b.tier).map(([cardId, { tier, nodeId }]) => ({
		tier,
		cardId,
		name: cardName(cardId),
		unlocked: currentMarks >= tier,
		firstIssueLabel: `#${issueNumberOf(nodeIds, nodeId)}`
	}));
}
/**
* The first shared number field (in printed order) an `ifThen(campaignLogAtLeast(field, N), moveCards(…))` reveals
* cards for — the same shape `ladderCardsIn` reads, so a campaign with no such field (MC10) never shows a ladder.
*
* Exported so `campaign-cover-model.ts`'s Dossier button can name "Bounty ladder" in its subtitle for a box that
* has one, the same detect-by-shape way this whole module already finds Wallets — never by campaign id.
*/
function ladderFieldOf(definition) {
	for (const node of definition.graph.nodes) for (const instruction of [
		...node.setup,
		...node.victory,
		...node.defeat ?? []
	]) {
		const step = instruction.step;
		if (step.kind !== "inGame") continue;
		for (const effect of step.effects) {
			if (effect.kind !== "if") continue;
			if (effect.condition.kind !== "campaignLog" || typeof effect.condition.atLeast !== "number") continue;
			if (effect.then.some((inner) => inner.kind === "moveCards" && encounterSetAsidePrintedId(inner.cards) !== null)) return effect.condition.field;
		}
	}
	return null;
}
/** Per-field flavor for the ladder's own title bar — the printed sheet's section name, in this box's own words. */
var LADDER_FIELD_TITLE = { headhunterDefeated: "Badoon Bounty" };
/**
* The Bounty Ladder panel (design tile 19): null for a definition with no ladder-shaped field at all, or one whose
* setup never actually reveals a rung (nothing to show yet). Every rung, name and mark count comes straight off
* `bountyLadderRungs`/`record.shared` — the title bar is the one piece of box-specific flavor, keyed by field id
* like `WORLD_FIELD_PRESENTATION` above, never by campaign id.
*/
function campaignDossierBountyLadder(record, definition, cardName) {
	const fieldId = ladderFieldOf(definition);
	if (!fieldId) return null;
	const marksValue = record.shared[fieldId];
	const currentMarks = marksValue?.kind === "number" ? marksValue.value : 0;
	const rungs = bountyLadderRungs(definition, fieldId, currentMarks, cardName);
	if (rungs.length === 0) return null;
	const fieldMeta = definition.logFields.find((field) => field.id === fieldId);
	const presentation = WORLD_FIELD_PRESENTATION[fieldId];
	const countLabel = presentation && "label" in presentation ? presentation.label : fieldMeta?.label ?? fieldId;
	return {
		title: LADDER_FIELD_TITLE[fieldId] ?? (fieldMeta?.label ?? fieldId).toUpperCase(),
		marksLabel: `${currentMarks} ${countLabel.toUpperCase()}`,
		rungs,
		caption: "Each rung stays in every remaining issue once it joins — the ladder only ever climbs."
	};
}
/** `{ field, threshold }` for a `when` shaped exactly like `sm.ts`'s own `crossed(n)`: "the tracked field is now at
* least `threshold`, and it was not before" — `null` for any other predicate shape (every other box's `if`s). */
function crossedNodeShape(when) {
	if (when.kind !== "and" || when.of.length !== 2) return null;
	const [first, second] = when.of;
	if (!first || !second) return null;
	if (first.kind !== "valueAtLeast" || first.value.kind !== "field") return null;
	if (first.amount.kind !== "const" || typeof first.amount.value !== "number") return null;
	if (second.kind !== "not" || second.of.kind !== "valueAtLeast" || second.of.value.kind !== "field") return null;
	if (second.of.amount.kind !== "const" || second.of.amount.value !== first.amount.value) return null;
	return {
		field: first.value.field,
		threshold: first.amount.value
	};
}
/** Every `appendToList` (recursively, through `forEachSeat`/`if`) in `ops` naming a `conditionalInstructions` id
* whose own text is a repeating "Setup:" instruction (MC27 p. 5's pink-box rule, `sm.ts`'s own header comment: "a
* bullet printed with a 'Setup:' label is a pink, repeating instruction"). */
function inForceInstructionIdsIn(ops, definition) {
	const instructions = definition.conditionalInstructions ?? {};
	const found = [];
	for (const op of ops) if (op.kind === "appendToList" && op.value.kind === "const" && typeof op.value.value === "string") {
		if (instructions[op.value.value]?.text.startsWith("Setup:")) found.push(op.value.value);
	} else if (op.kind === "forEachSeat") found.push(...inForceInstructionIdsIn(op.ops, definition));
	else if (op.kind === "if") {
		found.push(...inForceInstructionIdsIn(op.then, definition));
		if (op.else) found.push(...inForceInstructionIdsIn(op.else, definition));
	}
	return found;
}
/** Every `{ field, threshold, inForceIds }` an `everyNodeVictory` `if(crossed(field, n), then: […])` names, in
* printed order (MC27 p. 5's "whenever a node is marked"). A campaign with no such shape (every box but MC27
* today) returns an empty list. */
function reputationNodesOf(definition) {
	const found = [];
	const walk = (ops) => {
		for (const op of ops) if (op.kind === "if") {
			const shape = crossedNodeShape(op.when);
			if (shape) found.push({
				...shape,
				inForceIds: inForceInstructionIdsIn(op.then, definition)
			});
			walk(op.then);
			if (op.else) walk(op.else);
		} else if (op.kind === "forEachSeat") walk(op.ops);
	};
	for (const instruction of definition.everyNodeVictory ?? []) if (instruction.step.kind === "betweenGames") walk(instruction.step.ops);
	return found;
}
/**
* The reputation track panel (design tile 19's MC27 counterpart): null for a definition with no crossed-node shape
* at all. Every node's `marked`/`inForceText` reads straight off `record.shared[field]` and the definition's own
* conditional instructions — never invented copy, the same discipline every other Dossier panel in this file uses.
*/
function campaignDossierReputationTrack(record, definition) {
	const nodes = reputationNodesOf(definition);
	if (nodes.length === 0) return null;
	const fieldId = nodes[0].field;
	const value = record.shared[fieldId];
	const currentValue = value?.kind === "number" ? value.value : 0;
	const fieldMeta = definition.logFields.find((field) => field.id === fieldId);
	const presentation = WORLD_FIELD_PRESENTATION[fieldId];
	const label = presentation && "label" in presentation ? presentation.label : fieldMeta?.label ?? fieldId;
	const instructions = definition.conditionalInstructions ?? {};
	return {
		label,
		valueLabel: `${currentValue} ${label.toUpperCase()}`,
		nodes: nodes.map(({ threshold, inForceIds }) => {
			const marked = currentValue >= threshold;
			return {
				node: threshold,
				marked,
				inForceText: marked ? inForceIds.map((id) => instructions[id].text) : []
			};
		}),
		caption: "Each node stays marked once crossed — a marked node's own \"Setup:\" instructions join every remaining issue."
	};
}
var HIDDEN_PLACEHOLDER = "not yet known";
/**
* `heroNameOf` first (Power Stone Control names an identity, and a player-facing screen should say "Rocket", not
* a card id) — `cardName` is the fallback for a `cardRef` naming something that isn't a seat's identity.
*/
function bigValueOf(value, heroNameOf, cardName) {
	if (!value) return "—";
	switch (value.kind) {
		case "number": return String(value.value);
		case "flag": return value.value ? "Yes" : "—";
		case "cardList": return String(value.cardIds.length);
		case "strikeList": return String(value.struck.length);
		case "cardRef": return heroNameOf?.(value.cardId) ?? cardName?.(value.cardId) ?? value.cardId;
		default: return "—";
	}
}
/**
* The Log tab's "In force now" box, box-driven the same way The World is: every shared field this run tracks
* (mode-gated and hidden fields already dropped by `campaignLogSheet`) whose `WORLD_FIELD_PRESENTATION` entry
* marks it `inForce`, in the field's printed order. MC10 shows exactly what it always has (`experimental`,
* `delayCounters`); GMW shows the fields that feed a later setup (`headhunterDefeated`, `collectionCount`,
* `powerStoneControl`, `evasionCounters`) — nothing here checks `campaignId`.
*/
function inForceWorldRows(record, definition, cardName, heroNameOf) {
	return campaignLogSheet(definition, record, cardName).shared.flatMap((field) => {
		if (field.rendered === HIDDEN_PLACEHOLDER) return [];
		const presentation = WORLD_FIELD_PRESENTATION[field.id];
		if (!presentation || "hidden" in presentation || !presentation.inForce) return [];
		const wording = presentation.inForce === true ? {
			label: presentation.label,
			note: presentation.when
		} : presentation.inForce;
		return [{
			label: wording.label,
			value: bigValueOf(record.shared[field.id], heroNameOf, cardName),
			note: wording.note
		}];
	});
}
function ordinal(n) {
	const mod100 = n % 100;
	if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
	switch (n % 10) {
		case 1: return `${n}st`;
		case 2: return `${n}nd`;
		case 3: return `${n}rd`;
		default: return `${n}th`;
	}
}
/** `seatOfCard.get(cardId)` resolved to a hero name, or null when this card's grant has no known owning seat. */
function heroNameOfSeatOrNull(seatOfCard, cardId, heroNameOfSeat) {
	const seatNumber = seatOfCard.get(cardId);
	return seatNumber === void 0 ? null : heroNameOfSeat(seatNumber);
}
/**
* A card-list field's Log row in plain words, keyed by field id: what the cards in it do from here on, in place of
* the instruction's whole printed sentence (MC32 p. 7: Future Past cards found in the encounter deck, discard pile
* or in play are recorded and shuffled into every later encounter deck).
*/
var CARD_LIST_LOG_WORDS = { futurePast: {
	verb: "Recorded",
	detail: "Joins later encounter decks."
} };
function campaignDossierLog(record, definition, cardName = (id) => id, heroNameOf = (id) => id) {
	const heroNameOfSeat = (seatNumber) => {
		const seat = record.seats.find((candidate) => candidate.seatNumber === seatNumber);
		return seat ? heroNameOf(seat.identityCardId) : null;
	};
	const nodeIds = definition.graph.nodes.map((node) => node.id);
	const sections = [];
	let rewinds = 0;
	for (const node of definition.graph.nodes) {
		const resolved = record.position.resolved[node.id];
		if (!resolved) continue;
		const attempts = record.history.filter((entry) => entry.nodeId === node.id);
		const winning = attempts.find((entry) => entry.outcome === "won");
		const winIndex = winning ? attempts.indexOf(winning) + 1 : attempts.length;
		const story = issueStoryFor(definition.campaignId, node.id);
		const entries = [];
		attempts.forEach((entry, index) => {
			if (entry.outcome === "won") return;
			rewinds += 1;
			entries.push({
				key: `${node.id}:rewind:${index}`,
				headline: `Attempt ${index + 1} lost · rewound`,
				detail: "Log restored to issue start; nothing kept from that game.",
				citation: definition.loss.citation ?? ""
			});
		});
		if (winning) {
			const fieldLabel = fieldLabelOf(definition);
			const seatOfCard = /* @__PURE__ */ new Map();
			for (const write of winning.steps.flatMap((step) => step.skipped ? [] : step.writes)) if (write.value.kind === "cardRef" && write.seatNumber !== null) seatOfCard.set(write.value.cardId, write.seatNumber);
			const unlisted = unlistedFieldIds(definition);
			for (const group of resolvedWritesOf(winning, (fieldId) => !unlisted.has(fieldId))) {
				const { field, seatNumber, value, stepIndex, writeIndex, step } = group;
				if (value.kind === "cardRef") continue;
				if (value.kind === "flag" && !value.value) continue;
				if (value.kind === "cardList" && value.cardIds.length === 0) continue;
				if (value.kind === "number" && value.value === 0) continue;
				const hero = seatNumber !== null ? heroNameOfSeat(seatNumber) : null;
				const cardsWords = value.kind === "cardList" ? CARD_LIST_LOG_WORDS[field] : void 0;
				if (value.kind === "choice" && field === "role" && hero) {
					entries.push({
						key: `${node.id}:write:${stepIndex}:${writeIndex}`,
						headline: `${hero} took the ${idWords(value.option)} role.`,
						detail: "Each player takes a different role.",
						citation: step.citation
					});
					continue;
				}
				const plain = plainWriteRows(field, value, hero, cardName);
				if (plain) {
					plain.forEach((row, rowIndex) => {
						entries.push({
							key: `${node.id}:write:${stepIndex}:${writeIndex}:${rowIndex}`,
							headline: row.headline,
							detail: row.detail,
							citation: step.citation
						});
					});
					continue;
				}
				if (cardsWords && value.kind === "cardList") {
					entries.push({
						key: `${node.id}:write:${stepIndex}:${writeIndex}`,
						headline: `${cardsWords.verb}: ${value.cardIds.map((id) => cardName(id)).join(", ")}`,
						detail: cardsWords.detail,
						citation: step.citation
					});
					continue;
				}
				const base = value.kind === "flag" ? fieldLabel(field) : value.kind === "number" ? deltaWords(field, value.value, pluralizeFieldWord(fieldLabel(field), field, value.value)) : value.kind === "cardList" ? `+ ${value.cardIds.map((id) => cardName(id)).join(", ")}` : value.kind === "choice" ? `${idWords(value.option)} ${fieldLabel(field)}` : `${renderLogValue(value, cardName)} ${fieldLabel(field)}`;
				entries.push({
					key: `${node.id}:write:${stepIndex}:${writeIndex}`,
					headline: hero ? `${base} → ${hero}` : base,
					detail: step.text,
					citation: step.citation
				});
			}
			winning.steps.forEach((step, stepIndex) => {
				if (step.skipped) return;
				const namedByListWrite = new Set(step.writes.flatMap((write) => write.value.kind === "cardList" ? write.value.cardIds : []));
				step.removedFromCampaign.forEach((card, removedIndex) => {
					entries.push({
						key: `${node.id}:removed:${stepIndex}:${removedIndex}`,
						headline: `${cardName(card.cardId)} removed from the campaign`,
						detail: "Gone for the rest of the campaign.",
						citation: step.citation
					});
				});
				step.grants.forEach((grant, grantIndex) => {
					if (namedByListWrite.has(grant.cardId)) return;
					const hero = heroNameOfSeatOrNull(seatOfCard, grant.cardId, heroNameOfSeat);
					const forRest = grant.permanence === "campaign" ? "for the rest of the campaign" : "for this game only";
					entries.push({
						key: `${node.id}:grant:${stepIndex}:${grantIndex}`,
						headline: `${cardName(grant.cardId)} added`,
						detail: hero ? `Added to ${hero}'s deck · ${forRest}.` : `Added to the deck · ${forRest}.`,
						citation: step.citation
					});
				});
			});
		}
		sections.push({
			nodeId: node.id,
			headline: `#${issueNumberOf(nodeIds, node.id)} · ${story?.villain ?? node.label}`,
			outcomeLabel: resolved === "completed" ? `WON · ${ordinal(winIndex)} try` : "LOST",
			entries
		});
	}
	const nextNode = record.position.nextNodeId ? definition.graph.nodes.find((node) => node.id === record.position.nextNodeId) : void 0;
	const nextStory = nextNode ? issueStoryFor(definition.campaignId, nextNode.id) : null;
	const next = nextNode ? {
		nodeId: nextNode.id,
		headline: `#${issueNumberOf(nodeIds, nextNode.id)} · ${nextStory?.villain ?? nextNode.label} · NEXT`,
		promise: nextStory?.blurb ?? nextNode.label
	} : null;
	const removedCount = record.removedFromCampaign.length;
	return {
		sections,
		next,
		inForce: [
			...inForceWorldRows(record, definition, cardName, heroNameOf),
			{
				label: "Struck",
				value: String(removedCount),
				note: removedCount > 0 ? "removed from the campaign" : "nothing lost yet"
			},
			{
				label: "Rewinds",
				value: String(rewinds),
				note: REWIND_NOTE_BY_CAMPAIGN[definition.campaignId] ?? "no penalty"
			}
		]
	};
}
/** Per-seat card-list fields whose cards the Heroes tab shows as that hero's campaign cards. */
var HERO_RECORDED_FIELDS = ["recordedCards"];
function campaignDossierHero(record, definition, seatNumber, cardOf) {
	const seat = record.seats.find((s) => s.seatNumber === seatNumber);
	if (!seat) return null;
	const identity = cardOf(seat.identityCardId);
	const isHero = identity?.type === "hero_identity";
	const alterEgo = isHero ? identity : null;
	const heroName = isHero ? heroFaceDisplayName(identity) : seat.identityCardId;
	const nodeIds = definition.graph.nodes.map((node) => node.id);
	const lostAt = lostAtNodeIdOf(record, nodeIds);
	const issues = definition.graph.nodes.map((node) => {
		const resolved = record.position.resolved[node.id];
		const state = node.id === record.position.nextNodeId ? "next" : node.id === lostAt ? "lost" : resolved === "completed" ? "won" : resolved === "failed" ? "lost" : "sealed";
		return {
			number: issueNumberOf(nodeIds, node.id),
			label: state === "won" ? "WON" : state === "lost" ? "LOST" : state === "next" ? "NEXT" : "—",
			state
		};
	});
	const cardRefFieldIds = definition.logFields.filter((field) => field.scope === "perSeat" && field.type.kind === "cardRef").map((field) => field.id);
	const fieldIdOfGrant = (cardId) => {
		for (const fieldId of cardRefFieldIds) {
			const value = seat.fields[fieldId];
			if (value?.kind === "cardRef" && value.cardId === cardId) return fieldId;
		}
		return null;
	};
	const recordedIds = HERO_RECORDED_FIELDS.flatMap((fieldId) => {
		const value = seat.fields[fieldId];
		return value?.kind === "cardList" ? value.cardIds : [];
	}).filter((id) => !seat.grants.some((grant) => grant.cardId === id));
	const campaignCards = [...seat.grants.map((grant) => ({
		cardId: grant.cardId,
		recorded: false
	})), ...recordedIds.map((id) => ({
		cardId: id,
		recorded: true
	}))].map(({ cardId: grantedCardId, recorded }) => {
		const grant = { cardId: grantedCardId };
		const card = cardOf(grant.cardId);
		const typeLabel = card ? card.type.replace(/_/g, " ") : "card";
		const textLine = card && "text" in card ? card.text.current : "";
		const grantFieldId = fieldIdOfGrant(grant.cardId);
		const improving = grantFieldId && !recorded ? nodeImprovingField(definition, grantFieldId) : null;
		return {
			cardId: grant.cardId,
			typeLabel,
			name: card?.name ?? grant.cardId,
			textLine: firstLineOf(textLine),
			improvesIn: nodeIndexLabel(definition, improving)
		};
	});
	const { counted: deckSize, pinned: pinnedCount } = seatDeckSizeSplit(seat);
	const role = seat.fields["role"];
	const stats = [
		...role?.kind === "choice" ? [{
			label: "Role",
			value: idWords(role.option),
			note: "chosen in #1"
		}] : [],
		{
			label: "Hit points",
			value: identity && "hp" in identity ? String(identity.hp) : "—",
			note: "base"
		},
		{
			label: "Deck",
			value: `${deckSize} + ${pinnedCount}`,
			note: "campaign cards don't count"
		},
		{
			label: "Aspect",
			value: seat.deck.aspects.join(" / ") || "—",
			note: "free to change"
		}
	];
	return {
		seatNumber: seat.seatNumber,
		identityCardId: seat.identityCardId,
		heroName,
		alterEgoName: alterEgo?.alterEgo.faceName ?? null,
		quote: quoteFor(definition, record, seat.identityCardId),
		issues,
		campaignCards,
		stats
	};
}
/**
* The card's own first non-empty line, skipping a leading "Unit Cost N." line (MC16 p. 5's Market price tag,
* carried on `PlayerCardCommon.unitCost`) — that's campaign data the wallet already shows as a price, not the
* card's effect, so a Market card's Heroes-tab row reads its ability instead of repeating the tag it was bought at.
*/
function firstLineOf(text) {
	const line = text.split("\n").find((candidate) => {
		const trimmed = candidate.trim();
		return trimmed.length > 0 && !/^unit cost \d+\.$/i.test(trimmed);
	});
	return line ? line.trim() : "";
}
/**
* The current (next) issue's opening line, when it's written for this hero specifically — the Hero sheet's speech
* bubble (design tile 14). A campaign with no current issue (won/lost), a box with no story, or a briefing line
* written for a different hero (or narrated) all produce no bubble rather than a guessed one.
*/
function quoteFor(definition, record, identityCardId) {
	const nodeId = record.position.nextNodeId;
	if (!nodeId) return null;
	const line = issueStoryFor(definition.campaignId, nodeId)?.briefing;
	if (!line || line.speaker.kind !== "hero" || line.speaker.identityId !== identityCardId) return null;
	return line.text;
}
export { nodesWritingField as a, ladderFieldOf as i, campaignDossierLog as n, walletFieldsOf as o, campaignDossierOverview as r, campaignDossierHero as t };
