import "./src-Bd5ah3Vu.js";
// src/view/highlights.ts
/**
* Every usable action ability on one card, in the order `legalActions`
* produced them. `Highlights.usableAbilities` only says a card has at least
* one; the board's ability control and the Inspect sheet's picker both need
* to know *which* and *how many*, so this is the one place that reads
* `LegalActions.legal` for that instead of each scene re-filtering it.
*/
function abilityActionsFor(actions, instanceId) {
	return legalEntriesOf(actions).filter((entry) => entry.action.kind === "useAbility" && entry.action.instanceId === instanceId);
}
/**
* The legal entries a seat may act on right now: its own turn's, or, during another player's turn, the Actions the
* engine lists under `notYourTurn` (RRG 1.8 "Player Turn", pp. 34-35; docs/phase7-wave7.md §4.1). Empty otherwise.
*/
function legalEntriesOf(actions) {
	return actions.kind === "turn" || actions.kind === "notYourTurn" ? actions.legal : [];
}
/** True when a seat that is not the active player has an Action to offer (an Action ability or an Action event). */
function hasOffTurnAction(actions) {
	return actions.kind === "notYourTurn" && actions.legal.length > 0;
}
var BASIC_ORDER = [
	"attack",
	"thwart",
	"recover",
	"changeForm",
	"endTurn"
];
/** The `ActionRef` kind each action-bar button corresponds to. */
var BASIC_KIND = {
	attack: "basicAttack",
	thwart: "basicThwart",
	recover: "basicRecover",
	changeForm: "changeForm",
	endTurn: "endTurn"
};
function highlights(actions) {
	if (actions.kind === "choice") {
		const { choice } = actions;
		return {
			...EMPTY,
			openChoice: {
				playerId: choice.playerId,
				promptKind: choice.prompt.kind,
				soleDecider: choice.soleDecider,
				authority: choice.authority,
				...choice.onBehalfOf ? { facingPlayerId: choice.onBehalfOf.facingPlayerId } : {},
				minSelections: choice.minSelections,
				maxSelections: choice.maxSelections,
				ordered: choice.ordered,
				options: choice.options.map((option) => ({
					optionId: option.optionId,
					label: option.label,
					instanceId: option.ref.kind === "card" ? option.ref.instanceId : null
				}))
			}
		};
	}
	if (actions.kind !== "turn" && !hasOffTurnAction(actions)) return EMPTY;
	const offTurn = actions.kind !== "turn";
	const playable = /* @__PURE__ */ new Set();
	const unplayable = /* @__PURE__ */ new Map();
	const usableAbilities = /* @__PURE__ */ new Set();
	const anyTarget = /* @__PURE__ */ new Set();
	const blocked = /* @__PURE__ */ new Map();
	const refusedAbilities = /* @__PURE__ */ new Map();
	const illegalEntries = actions.kind === "turn" || actions.kind === "notYourTurn" ? actions.illegal : [];
	for (const entry of legalEntriesOf(actions)) {
		if (entry.action.kind === "playCard") playable.add(entry.action.instanceId);
		if (entry.action.kind === "useAbility") usableAbilities.add(entry.action.instanceId);
		for (const target of entry.targets) anyTarget.add(target);
		for (const target of entry.blockedTargets) blocked.set(target.instanceId, target.message);
	}
	for (const entry of illegalEntries) {
		if (entry.action.kind === "playCard") unplayable.set(entry.action.instanceId, {
			code: entry.reason,
			message: entry.message
		});
		if (entry.action.kind === "useAbility" && /condition is not met/i.test(entry.message)) refusedAbilities.set(entry.action.instanceId, [...refusedAbilities.get(entry.action.instanceId) ?? [], entry.action.abilityId]);
		for (const target of entry.blockedTargets) if (!anyTarget.has(target.instanceId)) blocked.set(target.instanceId, target.message);
	}
	const basics = BASIC_ORDER.map((action) => {
		const kind = BASIC_KIND[action];
		if (offTurn) return {
			action,
			enabled: false,
			reason: "their turn",
			code: null,
			targets: []
		};
		const legal = legalEntriesOf(actions).find((entry) => entry.action.kind === kind);
		if (legal) return {
			action,
			enabled: true,
			reason: null,
			code: null,
			targets: legal.targets
		};
		const illegal = illegalEntries.find((entry) => entry.action.kind === kind);
		return {
			action,
			enabled: false,
			reason: basicReasonWording(action, illegal?.reason ?? null, illegal?.message ?? null),
			code: illegal?.reason ?? null,
			targets: []
		};
	});
	return {
		yourTurn: !offTurn,
		playable,
		unplayable,
		usableAbilities,
		refusedAbilities,
		anyTarget,
		blocked,
		basics,
		openChoice: null
	};
}
/**
* The "Why illegal?" line for a basic button. The engine's message is kept as it is, except for a change of form it
* refuses for want of its additional cost (`RuleSpec formChangeCost`, wave 8 §3.63): that message names every card
* that adds the cost and the engine's own shortfall, which is a paragraph, so the button says it in a few words and
* Inspect on the cost's card has the rest.
*/
function basicReasonWording(action, code, message) {
	if (action === "changeForm" && code === "insufficient_resources") return "can't pay the extra cost to change form";
	return message ?? "not available right now";
}
var EMPTY = {
	yourTurn: false,
	playable: /* @__PURE__ */ new Set(),
	unplayable: /* @__PURE__ */ new Map(),
	usableAbilities: /* @__PURE__ */ new Set(),
	anyTarget: /* @__PURE__ */ new Set(),
	blocked: /* @__PURE__ */ new Map(),
	basics: BASIC_ORDER.map((action) => ({
		action,
		enabled: false,
		reason: "wait for your turn",
		code: null,
		targets: []
	})),
	openChoice: null
};
export { legalEntriesOf as i, hasOffTurnAction as n, highlights as r, abilityActionsFor as t };
