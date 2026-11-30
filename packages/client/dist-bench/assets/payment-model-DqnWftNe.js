import { $r as doubledPaymentSource, Or as resolveValue, Qr as costHelpFor, S as minimumChosenX, T as playCostWith, Ts as inPlayPicksOf, U as cardOf, Xn as activeAbilityRefs, h as costAsDetermined, ri as paymentFor, sr as controllerOf, ut as locateCard, w as playCostOf } from "./setup-DwgtlrGq.js";
import { n as searchFindableIfSpent } from "./src-Bd5ah3Vu.js";
import { i as costReductionTotal, n as paymentContext, r as costReductionOptionsFor, t as judgePayment } from "./payment-verdict-B20P-zRR.js";
import { l as eachPlayerPhrase } from "./foe-words-1gIsln3S.js";
import { n as faceUpName, t as cardName } from "./names-Bs13_Idf.js";
import { a as nextPickSet } from "./guide-glide-run-DSigOJd0.js";
import { l as notForReason } from "./rules-reference-B2qmc0io.js";
// src/view/cost-choice-model.ts
/**
* Choosing an either/or cost branch, or how many counters an "up to N" cost removes — made up front, like every
* other cost pick (RRG 1.8 "Initiating Abilities", p. 24, step 5; docs/phase7-wave3.md §3.32, §3.36). `legalActions`
* offers the payable branches (`LegalAction.costBranches`) and the counter range (`LegalAction.costCounters`), but
* `example` only ever answers with the engine's own default (the first payable branch; the most counters) — the
* same gap `discard-choice-model.ts` fills for a "discard N cards" cost, mirrored here for these two.
*
* The branch labels are drawn straight from the ability's own printed `AbilityCost` shape (a small, generic
* describer covering the handful of cost kinds cycle 2 actually combines in an `either`), not restated as prose
* anywhere else — so a new `either` cost the pool adds later still gets a legible label with no client change,
* as long as its branches use vocabulary this file already knows.
*/
/**
* The question the cost-choice bar asks. A counter count says what the number is for ("Remove how many chi counters?"):
* "How many chi?" alone read as a caption, and the numbers beside it went unpressed (issue #856).
*/
function costChoiceTitle(prompt) {
	if (prompt.kind === "branch") return "Choose how to pay";
	return `Remove how many ${prompt.label === "counters" ? "counters" : `${prompt.label} counters`}?`;
}
/**
* The `AbilityCost` an action's `useAbility`/action-triggered `playCard` would pay, mirroring
* `discard-choice-model.ts`'s own lookup — resolved with `costAsDetermined` so a `conditional` cost (Navigation
* Column, 16172) shows the branch the board actually has, not the printed template.
*/
function actionAbilityCost(state, deps, playerId, action) {
	if (action.kind === "useAbility") return costAsDetermined(state, deps, action.instanceId, playerId, deps.abilities[action.abilityId]?.cost);
	if (action.kind !== "playCard") return void 0;
	return playCostWith(state, deps, action.instanceId, playerId, eventActionCost(state, deps, playerId, action.instanceId));
}
/** The cost of the Action ability a card in hand resolves when played, as determined; none when it has no Action. */
function eventActionCost(state, deps, playerId, instanceId) {
	for (const ref of activeAbilityRefs(state, instanceId)) {
		const definition = deps.abilities[ref.id];
		if (definition?.trigger.kind === "action") return costAsDetermined(state, deps, instanceId, playerId, definition.cost);
	}
}
var IN_PLAY_VERB = {
	exhaust: "exhaust",
	ready: "ready",
	return: "return",
	discard: "discard",
	damage: "deal 1 damage to",
	flip: "flip"
};
/**
* "exhaust Arms (Intact)", "discard 2 Gadget cards": a cost paid with cards in play (`exhaustCards`, `flipCards`, …),
* named by the title its query asks for when it names one, else by how many cards it takes.
*/
function inPlayPickPhrase(cost) {
	return inPlayPicksOf(cost).map(({ mode, pick }) => {
		const count = pick.max === void 0 ? pick.min <= 1 ? "any number of" : `${pick.min} or more` : pick.min === pick.max ? `${pick.min}` : `${pick.min}-${pick.max}`;
		const named = typeof pick.query.name === "string" ? pick.query.name : null;
		const what = named ?? (count === "1" ? "a card" : `${count} cards`);
		const subject = named && count !== "1" ? `${count} ${named}` : what;
		return `${IN_PLAY_VERB[mode]} ${subject}`;
	});
}
/**
* "The top N cards of your deck", for `AbilityCost.discardFromDeck` — a plain number, or a `ValueSpec` (Shield
* Spell, `mts` 21061: `eventAmount`, sized from a damage event this description is shown before any attack starts;
* Aunt May & Uncle Ben, `spdr` 31007: `ifElse(isAlterEgo(), 3, 2)`).
*
* Resolved to the real number this cost would pay right now whenever there's a game to resolve it against
* (`resolveContext`) — the same number `describeCost`'s caller already has state for. Without one (this function's
* own unit tests, which call it directly), or for a value nothing here can resolve without an event in progress
* (`eventAmount`), this falls back to a phrase that reads the value's own printed shape instead of the number:
* `ifElse(isAlterEgo(), …)`'s "the top 2 (3 in alter-ego) cards", the same two counts Aunt May & Uncle Ben prints.
*/
function discardFromDeckPhrase(value, resolveContext) {
	if (typeof value === "number") return `the top ${value} card${value === 1 ? "" : "s"}`;
	if ("choose" in value) {
		const { min, max } = value.choose;
		return min <= 1 ? `up to ${max} cards from the top` : `${min} to ${max} cards from the top`;
	}
	if (value.kind !== "eventAmount") {
		if (resolveContext) {
			const { state, deps, selfInstanceId, controllerId } = resolveContext;
			const n = resolveValue(state, value, {
				selfInstanceId,
				controllerId,
				event: null,
				bindings: {},
				deps
			}, deps);
			return `the top ${n} card${n === 1 ? "" : "s"}`;
		}
		if (value.kind === "conditional" && value.then.kind === "const" && value.else.kind === "const") return `the top ${value.else.value} (${value.then.value} in alter-ego) cards`;
	}
	return "however many cards it takes";
}
/**
* A short, generic phrase for one cost, covering the shapes cycle 2's `either` branches and counter costs use.
* `resolveContext` lets `discardFromDeck` show a `ValueSpec`'s real, resolved count; omit it only where there's no
* game to resolve against.
*/
function describeCost(cost, resolveContext = null) {
	const parts = [];
	if (cost.changeForm) parts.push(`change to ${cost.changeForm === "hero" ? "hero" : "alter-ego"} form`);
	if (cost.exhaustIdentity) parts.push("exhaust your hero");
	else if (cost.exhaustSelf) parts.push("exhaust this card");
	const everyone = eachPlayerPhrase(cost.eachPlayer);
	if (everyone) parts.push(everyone);
	if (cost.resources !== void 0) parts.push(typeof cost.resources === "number" ? `spend ${cost.resources} resource${cost.resources === 1 ? "" : "s"} of any type` : `spend ${Object.entries(cost.resources).filter(([, n]) => (n ?? 0) > 0).map(([type, n]) => `${n} ${type}`).join(", ")}`);
	if (cost.resourcesX) parts.push(`spend up to ${cost.resourcesX.max ?? "X"} resources of any type`);
	if (cost.spendCounters) {
		const { amount, counterType, upTo } = cost.spendCounters;
		parts.push(typeof amount === "number" ? `remove ${upTo ? "up to " : ""}${amount} ${counterType} counter${amount === 1 ? "" : "s"}` : `remove X ${counterType} counters`);
	}
	if (cost.dealEncounterCards) parts.push(`deal yourself ${cost.dealEncounterCards} facedown encounter card`);
	if (cost.discardFromDeck !== void 0) parts.push(`discard ${discardFromDeckPhrase(cost.discardFromDeck, resolveContext)} of your deck`);
	parts.push(...inPlayPickPhrase(cost));
	if (cost.damageSelf) parts.push(`take ${cost.damageSelf}${cost.damageSelfUnpreventable ? " unpreventable" : ""} damage`);
	if (cost.healIdentity) parts.push(`heal ${cost.healIdentity} damage from your identity`);
	if (cost.healCharacter) parts.push(`heal ${cost.healCharacter.amount} damage from a character you choose`);
	if (cost.discardSelf) parts.push("discard this card");
	return parts.length > 0 ? parts.join(", ") : "pay this cost";
}
/**
* The either/or branch an action is paid on when the player is not asked which: the one branch `legalActions` lists as
* payable. Without it the payment step reads the cost as the engine's default, the first branch, which may be the one
* that cannot be paid. Sinking Ferry with too few [energy] left only "exhaust a hero or ally you control": after the
* player picked the ally the board asked for two [energy] (issue #993). Undefined when there is a real choice (the
* branch prompt answers it) or no either/or cost.
*/
function impliedCostSelection(entry) {
	const only = entry.costBranches?.length === 1 ? entry.costBranches[0] : void 0;
	return only === void 0 ? void 0 : { branch: only };
}
/**
* The selection a payment step uses: what the player answered (a branch, a counter count) over the implied branch, so a
* counter count asked on the one payable branch still carries that branch.
*/
function mergedCostSelection(entry, picked) {
	const implied = impliedCostSelection(entry);
	return implied || picked ? {
		...implied,
		...picked
	} : void 0;
}
/**
* A branch or counter-count prompt for this action, or null when there is nothing to ask: no `either`/"up to N"
* cost at all, only one branch is payable right now, or the counter range has no real width (`min === max`, the
* only case `legalActions` itself would already have answered unambiguously).
*/
function costChoicePromptFor(state, deps, entry) {
	if (entry.costBranches && entry.costBranches.length > 1) {
		const branches = actionAbilityCost(state, deps, entry.example.playerId, entry.action)?.either ?? [];
		const selfInstanceId = "instanceId" in entry.action ? entry.action.instanceId : null;
		const resolveContext = selfInstanceId ? {
			state,
			deps,
			selfInstanceId,
			controllerId: entry.example.playerId
		} : null;
		return {
			kind: "branch",
			options: entry.costBranches.map((branch) => ({
				branch,
				label: branches[branch] ? describeCost(branches[branch], resolveContext) : `option ${branch + 1}`
			}))
		};
	}
	if (entry.costCounters && entry.costCounters.min < entry.costCounters.max) {
		const counterType = actionAbilityCost(state, deps, entry.example.playerId, entry.action)?.spendCounters?.counterType ?? "counters";
		return {
			kind: "counters",
			min: entry.costCounters.min,
			max: entry.costCounters.max,
			label: counterType
		};
	}
	return null;
}
// src/view/cost-help-model.ts
/**
* Another player paying a part of a cost in the user's place (`RuleSpec costsPayableByAnyPlayer`, "While paying costs
* on attached card, any player may help pay those costs"; docs/phase7-wave10-hero-packs.md H3.19).
*
* A helper's resources and cards need nothing new: the engine lists them as payment sources and cost picks, and the
* payment bar already says who helped (`payment-model.ts`). What a card cannot carry is a part worded "you" with no
* card named ("take 2 damage", "discard the top card of your deck"). `legalActions` says who can pay each such part
* right now (`LegalAction.costHelp`); `example` has the user pay it whenever they can. This module is the pure read of
* that offer and of the answer: the prompts to ask before the command is built, the `costSelection.paidBy` an answer
* makes, and the words for the bar. Every judgement stays the engine's: a named helper is checked by `tryPayment` or by
* the command itself, and `costHelpFor` gives a helper the reason they cannot.
*/
/** What each part asks of whoever pays it, as the prompt's title and as the bar's line. */
var PART_WORDS = {
	damageSelf: {
		ask: "takes the damage",
		did: "the damage"
	},
	indirectDamage: {
		ask: "takes the indirect damage",
		did: "the indirect damage"
	},
	discardFromDeck: {
		ask: "discards from their deck",
		did: "the discard from their deck"
	},
	discardRandomFromHand: {
		ask: "discards at random from their hand",
		did: "the random discard from their hand"
	},
	dealEncounterCards: {
		ask: "is dealt the encounter card",
		did: "the encounter card dealt"
	}
};
var nameOf = (state, playerId) => {
	const seat = state.players.find((player) => player.playerId === playerId);
	return seat && faceUpName(state, seat.identity.instanceId) || "Another player";
};
/**
* The questions this action asks: one per part more than one player can pay, or that only another player can. A part
* only the user can pay is not asked (there is nothing to choose), and an action with no `costHelp` asks nothing.
*/
function costHelpPromptsFor(state, entry, deps) {
	const userId = entry.example.playerId;
	return (entry.costHelp ?? []).filter((help) => help.payers.some((payer) => payer !== userId)).map((help) => ({
		part: help.part,
		title: `Who ${PART_WORDS[help.part].ask}?`,
		options: help.payers.map((playerId) => ({
			playerId,
			label: playerId === userId ? "You" : nameOf(state, playerId)
		})),
		unavailable: deps ? state.players.map((player) => player.playerId).filter((playerId) => !help.payers.includes(playerId)).flatMap((playerId) => {
			const answer = costHelpFor(state, userId, entry.action, playerId, {}, deps).find((candidate) => candidate.part === help.part);
			return answer && !answer.ok ? [{
				playerId,
				label: playerId === userId ? "You" : nameOf(state, playerId),
				reason: answer.message
			}] : [];
		}) : []
	}));
}
/**
* `entry` with the answers to its prompts in the command its `example` is: each `[part, payer]` goes through
* `withCostHelper`, so a part the user pays is left out of `paidBy`. Later steps (a branch pick, a payment) start from
* this command's `paidBy`, so the answer is not asked twice.
*/
function withCostHelpAnswers(entry, answers) {
	const { example } = entry;
	if (example.type !== "useAbility" && example.type !== "playCard") return entry;
	let selection = example.costSelection;
	for (const [part, payer] of answers) selection = withCostHelper(selection, example.playerId, part, payer);
	const { costSelection: _old, ...rest } = example;
	return {
		...entry,
		example: {
			...rest,
			...selection ? { costSelection: selection } : {}
		}
	};
}
/**
* `selection` with the parts of `entry`'s command that another player pays carried over (a branch pick or a counter
* count is built from nothing, and would otherwise lose them). Undefined when there is nothing to say.
*/
function withEntryPayers(entry, selection) {
	const { example } = entry;
	const paidBy = example.type === "useAbility" || example.type === "playCard" ? example.costSelection?.paidBy : void 0;
	if (!paidBy || Object.keys(paidBy).length === 0) return selection;
	return {
		...selection,
		paidBy: {
			...paidBy,
			...selection?.paidBy
		}
	};
}
/**
* Every other player `command` takes something from, in seat order: the cards it names in `costChoices` (a discard
* from hand, a card in play) that sit in another player's hand or area, the parts `costSelection.paidBy` hands them,
* and `fromPayment`, the helpers a payment already found (their hand cards and resource abilities). Empty for any
* command that touches only the user's own things, which is every command off a card without the shared-cost rule.
*/
function consentHelpersOf(state, userId, command, fromPayment = []) {
	const cards = /* @__PURE__ */ new Map();
	const add = (playerId, ids) => {
		const list = cards.get(playerId) ?? [];
		for (const id of ids) if (!list.includes(id)) list.push(id);
		cards.set(playerId, list);
	};
	for (const helper of fromPayment) add(helper.playerId, helper.instanceIds);
	const choices = command.type === "useAbility" || command.type === "playCard" ? command.costChoices : void 0;
	for (const ids of Object.values(choices ?? {})) for (const id of ids) {
		const owner = state.players.find((player) => player.hand.includes(id))?.playerId ?? (command.type === "useAbility" ? controllerOf(state, id) : null);
		if (owner && owner !== userId) add(owner, [id]);
	}
	const selection = command.type === "useAbility" || command.type === "playCard" ? command.costSelection : void 0;
	const parts = new Map(costHelpersOf(state, userId, selection).map((helper) => [helper.playerId, helper.parts]));
	return state.players.map((player) => player.playerId).filter((playerId) => cards.has(playerId) || parts.has(playerId)).map((playerId) => ({
		playerId,
		instanceIds: cards.get(playerId) ?? [],
		parts: parts.get(playerId) ?? []
	}));
}
/** "the damage", "the random discard from their hand": what a helper agrees to pay, for the consent bar. */
var costPartDid = (part) => PART_WORDS[part].did;
/**
* `selection` with `payer` paying `part`: named in `paidBy` when they are not the user, removed from it when they
* are (the user pays whatever is not named). Undefined when nothing is left to say.
*/
function withCostHelper(selection, userId, part, payer) {
	const { paidBy, ...rest } = selection ?? {};
	const { [part]: _replaced, ...others } = paidBy ?? {};
	const next = payer === userId ? others : {
		...others,
		[part]: payer
	};
	const merged = {
		...rest,
		...Object.keys(next).length > 0 ? { paidBy: next } : {}
	};
	return Object.keys(merged).length > 0 ? merged : void 0;
}
/** The other players `selection` hands a part to, in seat order, each with the parts they pay: who must agree. */
function costHelpersOf(state, userId, selection) {
	const entries = Object.entries(selection?.paidBy ?? {});
	return state.players.map((player) => player.playerId).filter((playerId) => playerId !== userId).map((playerId) => ({
		playerId,
		parts: entries.filter(([, payer]) => payer === playerId).map(([part]) => part)
	})).filter((helper) => helper.parts.length > 0);
}
/** "Helped by Spider-Man: the damage", one line per other player `selection` hands a part to. */
function costHelpLines(state, userId, selection) {
	return costHelpersOf(state, userId, selection).map((helper) => `Helped by ${nameOf(state, helper.playerId)}: ${helper.parts.map((part) => PART_WORDS[part].did).join(", ")}`);
}
// src/view/payment-model.ts
/**
* Opens payment for an action, with nothing picked yet. Null when the action
* needs no payment, in which case the caller should just dispatch it.
*
* It deliberately does *not* start from `query.suggested`, the engine's own
* smallest working payment. Opening a payment that is already paid reads as the
* game having decided for you: the bar says "PAYING 2 / 2" the instant you tap
* a card, and a resource you never chose is already marked as spent. The count
* is meant to fill up as you pick, the way the design canvas shows it.
*/
function beginPayment(state, playerId, action, target, deps, controllerId = null, costSelection, costChoices, abilityId, into) {
	const prints = printsXCost(state, action);
	const least = prints && action.kind === "playCard" ? minimumChosenX(state, deps, action.instanceId, abilityId) : 0;
	const query = paymentFor(state, playerId, action, paymentContext(target, controllerId, costSelection, costChoices, abilityId, into, prints ? least : void 0), deps);
	if (!query) return null;
	const range = prints ? {
		min: least,
		max: mostX(state, playerId, action, target, controllerId, costSelection, costChoices, abilityId, into, least, deps)
	} : null;
	return {
		action,
		target,
		controllerId,
		...costSelection ? { costSelection } : {},
		...costChoices ? { costChoices } : {},
		...abilityId ? { abilityId } : {},
		...into !== void 0 ? { into } : {},
		...range ? {
			x: least,
			xRange: range
		} : {},
		...searchFindableOf(state, deps, playerId, action, abilityId, query),
		query,
		picked: [],
		reductions: []
	};
}
function searchFindableOf(state, deps, playerId, action, abilityId, query) {
	if (action.kind !== "playCard") return {};
	let answer;
	try {
		answer = searchFindableIfSpent(state, deps, playerId, action.instanceId, abilityId);
	} catch {
		return {};
	}
	const offered = new Set(query.sources.flatMap((source) => spentHandCardOf(source) ?? []));
	const findable = answer.findableIfSpent.filter((id) => offered.has(id));
	return answer.found || findable.length === 0 ? {} : { searchFindable: findable };
}
/** The hand card a source spends: a plain hand card, or one spent through its own ability ("When you spend this card"). */
var spentHandCardOf = (source) => source.kind === "handCard" || source.kind === "resourceAbility" && source.spendsHandCard ? source.instanceId : null;
/**
* "Swarm Tactics is in your hand: pay with it so Dynamic Duo can find it" (issue #966), while no card the search would
* find is picked to pay. Null once one is, or when the play has no such search.
*/
function searchNoteOf(state, payment) {
	const findable = payment.searchFindable;
	if (!findable || findable.length === 0 || payment.action.kind !== "playCard") return null;
	const pickedCards = new Set(payment.query.sources.filter((source) => payment.picked.includes(source.optionId)).flatMap((source) => spentHandCardOf(source) ?? []));
	if (findable.some((id) => pickedCards.has(id))) return null;
	const names = [...new Set(findable.map((id) => cardName(state, id)))];
	const subject = cardName(state, payment.action.instanceId);
	if (names.length === 1) return `${names[0]} is in your hand: pay with it so ${subject} can find it`;
	return `${names.length === 2 ? names.join(" and ") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`} are in your hand: pay with one so ${subject} can find it`;
}
/** True for a play of a card printed with an X cost (`specialCost: "X"`), whose X the player names in the pay step. */
function printsXCost(state, action) {
	if (action.kind !== "playCard") return false;
	const card = cardOf(state, action.instanceId);
	return !!card && "specialCost" in card && card.specialCost === "X";
}
/** The most X anyone could pay for, found the way the engine says: raise X until its pay step has no payment. */
function mostX(state, playerId, action, target, controllerId, costSelection, costChoices, abilityId, into, least, deps) {
	let best = least;
	for (let x = least + 1; x <= least + X_PROBE_LIMIT; x += 1) {
		const query = paymentFor(state, playerId, action, paymentContext(target, controllerId, costSelection, costChoices, abilityId, into, x), deps);
		if (!query || poolTotal(query.requirement) > 0 && query.suggested.length === 0) break;
		best = x;
	}
	return best;
}
/** More than any hand and table can pay for; the probe stops at the first X the engine cannot be paid for anyway. */
var X_PROBE_LIMIT = 30;
/**
* Names a different X. The payment is priced again at that X (the engine's `paymentFor`), and the sources the player
* already picked stay picked wherever the engine still offers them. Clamped to the range; a no-op off an X cost.
*/
function setPaymentX(state, playerId, payment, x, deps) {
	if (!payment.xRange) return payment;
	const next = Math.max(payment.xRange.min, Math.min(payment.xRange.max, Math.trunc(x)));
	if (next === payment.x) return payment;
	const query = paymentFor(state, playerId, payment.action, paymentContext(payment.target, payment.controllerId, payment.costSelection, payment.costChoices, payment.abilityId, payment.into, next), deps);
	if (!query) return payment;
	const offered = new Set(query.sources.map((source) => source.optionId));
	return {
		...payment,
		x: next,
		query,
		picked: payment.picked.filter((id) => offered.has(id))
	};
}
/**
* Toggles one source in or out of the payment. A hand card can be spent only once, so picking one way of spending it
* (Organizational Support as a plain resource, or through its "When you spend this card" ability with one set of
* exhausted cards or another; Energy Siphon at one amount of damage or another) drops any other way already picked for
* that card (issue #279: the engine refused both, and the bar never said why).
*/
function togglePayment(payment, optionId) {
	const group = parsePickGroupTile(optionId);
	if (group) {
		const next = pickGroupNext(payment, group.base, group.candidate);
		if (!next) return payment;
		const others = payment.picked.filter((id) => !pickGroupWays(payment.query.sources, group.base).some((w) => w.optionId === id));
		return {
			...payment,
			picked: next.optionId === null ? others : [...others, next.optionId]
		};
	}
	const exhaust = parseExhaustPick(optionId);
	if (exhaust) {
		const next = exhaustPickOptionId(payment, exhaust.card, exhaust.candidate);
		if (next === null) return payment;
		const others = payment.picked.filter((id) => handCardSpentBy(payment, id) !== exhaust.card);
		return {
			...payment,
			picked: [...others, next]
		};
	}
	if (payment.picked.includes(optionId)) return {
		...payment,
		picked: payment.picked.filter((id) => id !== optionId)
	};
	const card = handCardSpentBy(payment, optionId);
	const kept = card ? payment.picked.filter((id) => handCardSpentBy(payment, id) !== card) : payment.picked;
	return {
		...payment,
		picked: [...kept, optionId]
	};
}
/**
* A hand card spent through its own "When you spend this card, exhaust up to N … → generate …" ability is one engine
* option per set of cards exhausted (Organizational Support with four S.H.I.E.L.D. cards ready: 14 options, issue
* #326). These are the options of `card` whose only choice is that set: none with an amount (`costSelection`; Energy
* Siphon's damage stays one tile per amount).
*/
function exhaustPickOptions(sources, card) {
	return sources.filter((source) => source.spendsHandCard && source.instanceId === card && source.costChoices && source.costSelection === void 0);
}
/** The cards a source's own cost picks. */
var picksOf = (source) => Object.values(source?.costChoices ?? {}).flat();
/**
* The one card a resource ability's own cost picks, which is what tells its options apart: every option of Sync Ratio
* names the same SP//dr Suit (issue #601), and each of Jet Belt's the same Jet Belt. So it is the card the option's tile
* shows, its stop on the focus route and the card a tap on it means. Null for a source with no such pick.
*/
function pickedCardOf(source) {
	if (source.kind !== "resourceAbility" || source.spendsHandCard) return null;
	const picks = picksOf(source);
	return picks.length === 1 ? picks[0] : null;
}
/** The option id without the cards its own cost picks ("@<slot>=<id>,..."): what is common to one ability's options. */
var optionBase = (optionId) => optionId.split("@")[0];
/**
* The bases (`optionBase`) of resource abilities whose cost picks any number of cards to exhaust, one engine option per
* subset (Enhanced Combat Sense: exhaust any Weapon/Tech upgrades). Told from a single pick (`pickedCardOf`: one option
* per card) by an option picking two cards or more. A hand card's own spending (`spendsHandCard`) is not one.
*/
function pickGroupBases(sources) {
	return [...new Set(sources.filter((source) => source.kind === "resourceAbility" && source.picksMany === true && !source.spendsHandCard && source.costSelection === void 0 && picksOf(source).length > 0).map((source) => optionBase(source.optionId)))].filter((base) => {
		const ways = pickGroupWays(sources, base);
		const alone = new Set(ways.filter((way) => picksOf(way).length === 1).map((way) => picksOf(way)[0]));
		return ways.flatMap(picksOf).every((card) => alone.has(card));
	});
}
/** Every option of one multi-pick ability, whatever it picks (the empty set included). */
function pickGroupWays(sources, base) {
	return sources.filter((source) => source.kind === "resourceAbility" && !source.spendsHandCard && optionBase(source.optionId) === base);
}
var PICK_GROUP = "pick:";
var pickGroupTileId = (base, candidate) => `${PICK_GROUP}${candidate}@${base}`;
function parsePickGroupTile(optionId) {
	if (!optionId.startsWith(PICK_GROUP)) return null;
	const at = optionId.indexOf("@");
	if (at < 0) return null;
	return {
		candidate: optionId.slice(5, at),
		base: optionId.slice(at + 1)
	};
}
/**
* What a tap on one multi-pick tile does: the set of cards the ability's picked option exhausts now, with `candidate`
* added or taken out. Null when no option exhausts that set; `optionId` is null for the empty set, which is no pick.
*/
function pickGroupNext(payment, base, candidate) {
	const ways = pickGroupWays(payment.query.sources, base).filter((way) => picksOf(way).length > 0);
	const current = picksOf(ways.find((way) => payment.picked.includes(way.optionId)));
	const next = nextPickSet(ways.map(picksOf), current, candidate);
	if (!next) return null;
	if (next.length === 0) return { optionId: null };
	const key = pickKey(next);
	const way = ways.find((w) => pickKey(picksOf(w)) === key);
	return way ? { optionId: way.optionId } : null;
}
/**
* The strip's tiles for a resource ability whose cost picks any number of cards: one tile per card it could exhaust,
* showing that card, in place of one per subset. A tap adds the card to the set or takes it out (`togglePayment`).
*/
function pickGroupTiles(state, payment) {
	const { sources } = payment.query;
	return pickGroupBases(sources).flatMap((base) => {
		const ways = pickGroupWays(sources, base);
		const exhausted = new Set(picksOf(ways.find((way) => payment.picked.includes(way.optionId))));
		return [...new Set(ways.flatMap(picksOf))].map((candidate) => {
			const alone = ways.find((way) => pickKey(picksOf(way)) === candidate);
			const spent = exhausted.has(candidate);
			const reachable = spent || pickGroupNext(payment, base, candidate) !== null;
			return {
				optionId: pickGroupTileId(base, candidate),
				kind: "resourceAbility",
				instanceId: candidate,
				label: cardName(state, candidate),
				pool: alone?.pool ?? {
					physical: 0,
					mental: 0,
					energy: 0,
					wild: 0
				},
				spent,
				helperName: null,
				amountNote: "exhaust",
				discardOrder: null,
				onTop: false,
				underSubject: null,
				orderNote: null,
				lockedReason: reachable ? null : "the game lists only some sets past eight cards: unpick one first",
				exhaustFor: ways[0].instanceId
			};
		});
	});
}
/**
* Every card a source stands for on the board, for the focus route and which cards read as spendable: the one card a
* single pick names, each card a multi-pick ability could exhaust (`pickGroupBases` over `sources`, the
* payment's options), else the source's own card.
*/
function sourceCardsOf(source, sources) {
	const one = pickedCardOf(source);
	if (one) return [one];
	if (picksOf(source).length >= 2 && pickGroupBases(sources).includes(optionBase(source.optionId))) return picksOf(source);
	return [source.instanceId];
}
/** A set of picked cards as one key: two options exhausting the same cards have the same key. */
var pickKey = (ids) => [...ids].sort().join(",");
var EXHAUST_PICK = "exhaust:";
var exhaustPickId = (card, candidate) => `${EXHAUST_PICK}${card}:${candidate}`;
function parseExhaustPick(optionId) {
	if (!optionId.startsWith(EXHAUST_PICK)) return null;
	const [card, candidate] = optionId.slice(8).split(":");
	return card && candidate ? {
		card,
		candidate
	} : null;
}
/**
* The engine option a tap on one exhaust tile (`PaymentSourceView.exhaustFor`) picks: the set of cards the hand card's
* picked way exhausts now, with `candidate` added or taken out. Taking out the last one spends the card plainly, so it
* stays picked. Null when no option exhausts that set (one card more than "up to 3").
*/
function exhaustPickOptionId(payment, card, candidate) {
	const { sources } = payment.query;
	const ways = exhaustPickOptions(sources, card);
	const set = new Set(picksOf(ways.find((way) => payment.picked.includes(way.optionId))));
	if (set.has(candidate)) set.delete(candidate);
	else set.add(candidate);
	if (set.size === 0) return sources.find((source) => source.kind === "handCard" && source.instanceId === card)?.optionId ?? null;
	const key = pickKey(set);
	return ways.find((way) => pickKey(picksOf(way)) === key)?.optionId ?? null;
}
/**
* The strip's tiles for a hand card whose way of spending picks cards to exhaust: one tile per card it could exhaust,
* in place of one per set (`PaymentSourceView.exhaustFor`). With two copies in hand, only one copy's tiles show: the
* copy whose interrupt is picked, else the first. Both copies' tiles would show every card twice, the same face and
* tag, and two picked ways exhausting one card are refused by the engine (the #279 symptom again).
*/
function exhaustPickTiles(state, payment) {
	const { sources } = payment.query;
	const cards = [...new Set(sources.filter((source) => source.spendsHandCard).map((source) => source.instanceId))].filter((card) => exhaustPickOptions(sources, card).length > 0);
	const shown = cards.find((card) => exhaustPickOptions(sources, card).some((way) => payment.picked.includes(way.optionId))) ?? cards[0];
	return (shown ? [shown] : []).flatMap((card) => {
		const ways = exhaustPickOptions(sources, card);
		const plain = sources.find((source) => source.kind === "handCard" && source.instanceId === card);
		const exhausted = new Set(picksOf(ways.find((way) => payment.picked.includes(way.optionId))));
		const most = Math.max(...ways.map((way) => picksOf(way).length));
		return [...new Set(ways.flatMap(picksOf))].map((candidate) => {
			const alone = ways.find((way) => pickKey(picksOf(way)) === candidate);
			const spent = exhausted.has(candidate);
			const reachable = spent || exhaustPickOptionId(payment, card, candidate) !== null;
			return {
				optionId: exhaustPickId(card, candidate),
				kind: "resourceAbility",
				instanceId: candidate,
				label: cardName(state, candidate),
				pool: alone ? poolLess(alone.pool, plain?.pool) : {
					physical: 0,
					mental: 0,
					energy: 0,
					wild: 0
				},
				spent,
				helperName: null,
				amountNote: "exhaust",
				discardOrder: null,
				onTop: false,
				underSubject: null,
				orderNote: null,
				lockedReason: reachable ? null : `exhausts up to ${most} cards`,
				exhaustFor: card
			};
		});
	});
}
/** What one pool adds over another, by type: an exhaust tile's share of its hand card's way of spending. */
function poolLess(pool, less) {
	const out = { ...pool };
	for (const type of Object.keys(out)) out[type] = Math.max(0, out[type] - (less?.[type] ?? 0));
	return out;
}
/** The hand card a source discards when it is picked, or null for a resource ability on a card that stays put. */
function handCardSpentBy(payment, optionId) {
	const source = payment.query.sources.find((candidate) => candidate.optionId === optionId);
	if (!source) return null;
	return source.kind === "handCard" || source.spendsHandCard ? source.instanceId : null;
}
/**
* The option a tap on the card itself toggles (the hand fan, Inspect's "Pay with"): the way it is already spent when
* one is picked, so the tap takes it back out, else the first way the engine offers.
*/
function cardTapOption(payment, instanceId) {
	const base = pickGroupBases(payment.query.sources).find((candidate) => pickGroupWays(payment.query.sources, candidate).some((way) => picksOf(way).includes(instanceId)));
	if (base) return pickGroupTileId(base, instanceId);
	const options = payment.query.sources.filter((source) => (pickedCardOf(source) ?? source.instanceId) === instanceId);
	return (options.find((source) => payment.picked.includes(source.optionId)) ?? options[0])?.optionId ?? null;
}
/**
* Toggles one `playCostReduction` ability in or out of the play (docs/phase7-wave3.md §3.20). A no-op for anything
* but a `playCard` action — nothing else carries `costReductionAbilities`.
*/
function toggleCostReduction(payment, option) {
	if (payment.action.kind !== "playCard") return payment;
	const matches = (r) => r.instanceId === option.instanceId && r.abilityId === option.abilityId;
	const reductions = payment.reductions.some(matches) ? payment.reductions.filter((r) => !matches(r)) : [...payment.reductions, {
		instanceId: option.instanceId,
		abilityId: option.abilityId
	}];
	return {
		...payment,
		reductions
	};
}
/**
* The pay step as the bar and the hand draw it. `verdict` is the engine's judgement of these exact picks
* (`payment-verdict.ts`): null while it is still being judged off the main thread, and judged here, in-thread, when
* left out (tests and the in-thread hosts). While it is judged, the bar keeps showing `shown`, the verdict on the picks
* before (Pay's readiness, its reason, a held overpay-only source), so it doesn't flicker on every tap; only `command`
* waits for the new verdict.
*/
function paymentView(state, playerId, payment, headline, deps, verdict = judgePayment(state, playerId, payment, deps), shown = null) {
	const { query, picked } = payment;
	const pricedSources = withSpentDoubling(state, playerId, payment, deps);
	const byOption = new Map(pricedSources.map((source) => [source.optionId, source]));
	const spendable = /* @__PURE__ */ new Map();
	const spent = /* @__PURE__ */ new Map();
	for (const source of pricedSources) if (picked.includes(source.optionId)) spent.set(source.optionId, source);
	else spendable.set(source.optionId, source);
	const countsToCost = (optionId) => byOption.get(optionId)?.overpayOnly !== true;
	const paid = picked.reduce((total, optionId) => total + (countsToCost(optionId) ? poolTotal(byOption.get(optionId)?.pool) : 0), 0);
	const overpayOnlyPaid = picked.reduce((total, optionId) => total + (countsToCost(optionId) ? 0 : poolTotal(byOption.get(optionId)?.pool)), 0);
	const { action } = payment;
	const subject = action.kind === "playCard" || action.kind === "useAbility" ? action.instanceId : null;
	const costReductionOptions = action.kind === "playCard" ? costReductionOptionsFor(state, playerId, action.instanceId, deps) : [];
	const reductionAmount = costReductionTotal(payment.reductions, deps);
	const drawn = verdict ?? shown;
	const covered = drawn?.covered ?? false;
	const accepted = drawn?.command != null;
	const requirement = reductionAmount > 0 ? {
		...query.requirement,
		generic: Math.max(0, query.requirement.generic - reductionAmount)
	} : query.requirement;
	const landing = subjectDiscardLanding(state, action);
	const order = discardOrderOf(state, playerId, picked, byOption, landing?.pile ?? null);
	const sources = pricedSources.map((source) => {
		const place = order.get(source.optionId);
		const underSubject = place?.underSubject && landing ? cardName(state, landing.id) : null;
		const onTop = place?.onTop ?? false;
		const pickedCard = pickedCardOf(source);
		return {
			...source,
			...pickedCard ? {
				pickedCard,
				pickedTucked: locateCard(state, pickedCard)?.kind === "tucked"
			} : {},
			spent: picked.includes(source.optionId),
			helperName: helperNameOf(state, playerId, source),
			amountNote: amountNoteOf(source),
			discardOrder: place?.position ?? null,
			onTop,
			underSubject,
			orderNote: onTop ? ON_TOP_NOTE : underSubject !== null ? underNoteFor(underSubject) : null,
			lockedReason: source.overpayOnly && !picked.includes(source.optionId) && !covered ? "Only to overpay: pick what pays for the card first" : null
		};
	});
	const exhaustTiles = [...exhaustPickTiles(state, payment), ...pickGroupTiles(state, payment)];
	const pickGroups = pickGroupBases(query.sources);
	const requiredTotal = poolTotal(requirement) + (query.chosenResources?.max ?? 0);
	const overpaid = accepted ? Math.max(0, paid - requiredTotal) + overpayOnlyPaid : 0;
	return {
		headline,
		subject,
		paid,
		required: poolTotal(requirement),
		requirement,
		requiredLabel: requiredLabelOf(poolTotal(requirement), chosenSpendRange(state, deps, playerId, payment)),
		priceNote: payment.destinationNote ?? (subject !== null && action.kind === "playCard" ? priceNoteFor(state, playerId, subject, deps) : null),
		searchNote: searchNoteOf(state, payment),
		outstanding: outstandingTypes({
			...query,
			requirement
		}, picked, byOption),
		spendable,
		spent,
		sources,
		tableSources: [
			...sources.filter((source) => (source.kind === "resourceAbility" || source.helperName !== null || source.tuckedUnder !== void 0) && !exhaustPickOptions(query.sources, source.instanceId).some((way) => way.optionId === source.optionId) && !pickGroups.includes(optionBase(source.optionId))),
			...exhaustTiles,
			...notForSources(state, query)
		],
		subjectInHand: subject !== null && locateCard(state, subject)?.kind === "hand",
		overpaid,
		lockedNote: ((held) => held ? `${held.label}: ${held.lockedReason}` : null)(sources.find((source) => source.lockedReason !== null) ?? notForSources(state, query)[0]) ?? exhaustLockedNote(state, exhaustTiles),
		payLabel: picked.length === 0 && poolTotal(requirement) === 0 && query.overpayMatters ? "Play without overpaying" : null,
		overpaidNote: overpaid > 0 ? `Overpaid by ${overpaid}` : null,
		orderNote: sources.find((source) => source.orderNote !== null)?.orderNote ?? null,
		helperLines: [...helperLinesOf(sources), ...costHelpLines(state, playerId, payment.costSelection)],
		command: verdict?.command ?? null,
		blockedBy: drawn?.blockedBy ?? null,
		judging: verdict === null,
		payReady: accepted,
		costReductionOptions,
		xPicker: payment.xRange && payment.x !== void 0 ? {
			value: payment.x,
			min: payment.xRange.min,
			max: payment.xRange.max,
			label: `X: ${payment.x} (${payment.xRange.min} to ${payment.xRange.max})`
		} : null,
		reductions: payment.reductions
	};
}
/** How many resources the player chooses to spend on top of the fixed cost ("spend up to 2", "spend X"), or null. */
function chosenSpendRange(state, deps, playerId, payment) {
	const chosen = payment.query.chosenResources;
	if (chosen) return chosen;
	if (payment.action.kind !== "useAbility") return null;
	const x = actionAbilityCost(state, deps, playerId, payment.action)?.resourcesX;
	return x ? {
		min: x.min ?? 0,
		max: x.max ?? null
	} : null;
}
/** The bar's denominator: the fixed cost, or the fixed cost plus a chosen spend's range ("1–2", "1+"). */
function requiredLabelOf(fixed, range) {
	if (!range) return `${fixed}`;
	const least = fixed + range.min;
	if (range.max === null) return `${least}+`;
	const most = fixed + range.max;
	return least === most ? `${most}` : `${least}–${most}`;
}
/**
* Every other player whose hand card or resource ability the current picks would spend, in seat order (never the
* payer themselves — they already agreed to their own play by opening it): an alliance card's helpers, and the holder
* of a hand card that can be spent for the payer on any payment (The Defenders, Everyday Hero). Empty for a payment
* that only spends the payer's own cards.
*/
function allianceHelpersOf(state, payerId, payment) {
	const byOption = new Map(payment.query.sources.map((source) => [source.optionId, source]));
	const byPlayer = /* @__PURE__ */ new Map();
	for (const optionId of payment.picked) {
		const source = byOption.get(optionId);
		if (!source) continue;
		const owner = controllerOf(state, source.instanceId);
		if (!owner || owner === payerId) continue;
		const list = byPlayer.get(owner) ?? [];
		list.push(source.instanceId);
		byPlayer.set(owner, list);
	}
	return state.players.map((player) => player.playerId).filter((playerId) => byPlayer.has(playerId)).map((playerId) => ({
		playerId,
		instanceIds: byPlayer.get(playerId)
	}));
}
var isCompactTag = (width) => width < 96;
/**
* The tag on a picked source: "spent", numbered for a discarded card ("spent 2"), "on top" for the card its pile will
* show last (the order is worth seeing), or "under <card>" when the card being paid for is discarded on top of the
* payment (an event). Compact: the number alone, "2▲" for on top and "2▼" for under the card being paid for.
*/
function spentTagText(source, compact = false) {
	if (source.discardOrder === null) return "spent";
	const n = source.discardOrder;
	if (compact) return source.onTop ? `${n}▲` : source.underSubject ? `${n}▼` : `${n}`;
	if (source.onTop) return `spent ${n} · on top`;
	if (source.underSubject) return `spent ${n} · under ${source.underSubject}`;
	return `spent ${n}`;
}
/**
* What the strip tile says about where its card comes from or what it is, apart from being spent: another hand's
* owner, the amount it takes, "overpay only", "from hand" or "in play". Compact: "extra" for an overpay-only source,
* the word that fits a narrow tile; the bar's own lock note says the whole rule.
*/
function sourceTagText(source, compact = false) {
	if (source.notFor) return "can't pay";
	if (source.helperName !== null) return source.helperName;
	if (source.amountNote !== null) return source.amountNote;
	if (source.overpayOnly) return compact ? "extra" : "overpay only";
	if (source.pickedTucked || source.tuckedUnder !== void 0) return "tucked";
	return source.spendsHandCard ? "from hand" : "in play";
}
/** The hover note on the "on top" card: what it means, and why the order matters. */
var ON_TOP_NOTE = "Picked last, so it ends up on top of your discard pile. Pepper Potts and other cards that read the top card use it next. To change the order, unpick a card and pick it again: it moves to the end.";
/** The note on the last card picked when the card being paid for is discarded on top of it (an event, RRG 1.8 p. 18). */
var underNoteFor = (subjectName) => `${subjectName} is discarded after it resolves, so it lands on top of your discard pile and your last pick ends second. To change the order, unpick a card and pick it again: it moves to the end.`;
/**
* Where the card being paid for goes after it resolves, when that is a discard pile: an event is discarded once its
* effects resolve (RRG 1.8 "Event", p. 18), to its owner's pile (RRG 1.8 "Ownership and Control", p. 31), after the
* payment cards went there. Read from the card's own type, the engine's rule (`resolve/play-card.ts`, `discardEvent`).
* Null for a card that enters play, and for an ability's cost.
*/
function subjectDiscardLanding(state, action) {
	if (action.kind !== "playCard") return null;
	if (cardOf(state, action.instanceId)?.type !== "event") return null;
	const owner = state.instances[action.instanceId]?.ownerId;
	return owner ? {
		id: action.instanceId,
		pile: owner
	} : null;
}
/**
* The sources with what each is worth for these picks. A waiting "treat the next card you spend as if it has double
* the resources" (`PaymentSource.doubledPool`) doubles one card of the payment, the one the engine names for the picks
* in their order (`doubledPaymentSource`); every other picked source is worth its plain `pool`. An unpicked source
* shows what it would add if picked next: doubled while no picked card takes the doubling yet.
*/
function withSpentDoubling(state, playerId, payment, deps) {
	const { query, picked } = payment;
	if (!query.sources.some((source) => source.doubledPool)) return query.sources;
	const doubledId = doubledPaymentSource(state, playerId, picked, deps);
	return query.sources.map((source) => {
		if (!source.doubledPool) return source;
		return (picked.includes(source.optionId) ? source.instanceId === doubledId : doubledId === null || doubledId === source.instanceId) ? {
			...source,
			pool: source.doubledPool
		} : source;
	});
}
/**
* Each picked hand card's place in its discard pile's share of the payment (`PaymentSourceView.discardOrder`), by
* option id. `landingPile` is the pile the card being paid for is discarded to after resolving, if it is one: that
* pile's last payment card ends under it, so it is not "on top" there. Another pile (an alliance helper's own) keeps
* its own order.
*/
function discardOrderOf(state, payerId, picked, byOption, landingPile) {
	const byPile = /* @__PURE__ */ new Map();
	for (const optionId of picked) {
		const source = byOption.get(optionId);
		if (source?.kind !== "handCard") continue;
		const pile = state.instances[source.instanceId]?.ownerId ?? payerId;
		byPile.set(pile, [...byPile.get(pile) ?? [], optionId]);
	}
	const order = /* @__PURE__ */ new Map();
	for (const [pile, optionIds] of byPile) optionIds.forEach((optionId, index) => {
		const last = index === optionIds.length - 1;
		const under = pile === landingPile;
		order.set(optionId, {
			position: index + 1,
			pile,
			onTop: last && !under,
			underSubject: last && under
		});
	});
	return order;
}
/** "Organizational Support exhausts up to 3 cards", once the picked way exhausts as many as it can; else null. */
function exhaustLockedNote(state, tiles) {
	const held = tiles.find((tile) => tile.lockedReason !== null);
	return held?.exhaustFor ? `${cardName(state, held.exhaustFor)} ${held.lockedReason}` : null;
}
/** Whose hand an alliance helper's card sits in, by hero name; null for anything the payer holds or in play. */
/** The strip tiles for `PaymentQuery.notForThisCard`: shown, never spendable (`PaymentSourceView.notFor`). */
function notForSources(state, query) {
	return (query.notForThisCard ?? []).map((entry) => {
		const card = cardOf(state, entry.instanceId);
		return {
			optionId: `notFor:${entry.instanceId}:${entry.abilityId}`,
			kind: "resourceAbility",
			instanceId: entry.instanceId,
			label: entry.label,
			pool: {
				physical: 0,
				mental: 0,
				energy: 0,
				wild: 0
			},
			spent: false,
			helperName: null,
			amountNote: null,
			discardOrder: null,
			onTop: false,
			underSubject: null,
			orderNote: null,
			lockedReason: notForReason(card && "text" in card ? card.text.current : ""),
			notFor: true
		};
	});
}
function helperNameOf(state, payerId, source) {
	if (source.kind !== "handCard") return null;
	const owner = state.players.find((player) => player.hand.includes(source.instanceId));
	if (!owner || owner.playerId === payerId) return null;
	return faceUpName(state, owner.identity.instanceId) ?? "Helper";
}
/** "take 2 damage" / "remove 2 threat" from the amount a source's own cost carries; null when it carries none. */
function amountNoteOf(source) {
	const selection = source.costSelection;
	if (!selection) return null;
	if (selection.damageSelf !== void 0) return `take ${selection.damageSelf} damage`;
	if (selection.removeThreat !== void 0) return `remove ${selection.removeThreat} threat`;
	return null;
}
/** "Helped by Ana: 1 energy, 1 mental", one line per helper in seat order of first pick, from the picked sources. */
function helperLinesOf(sources) {
	const byHelper = /* @__PURE__ */ new Map();
	for (const source of sources) {
		if (!source.spent || source.helperName === null) continue;
		const total = byHelper.get(source.helperName) ?? {};
		for (const [type, count] of Object.entries(source.pool)) if (count > 0) total[type] = (total[type] ?? 0) + count;
		byHelper.set(source.helperName, total);
	}
	return [...byHelper].map(([name, pool]) => {
		return `Helped by ${name}: ${Object.entries(pool).map(([type, count]) => `${count} ${type}`).join(", ") || "nothing"}`;
	});
}
/**
* The one line that explains a price the card does not print: "Steve Rogers: 3 → 2". Null when the card costs
* what it says, which is the overwhelmingly common case and wants no words at all.
*/
function priceNoteFor(state, playerId, subject, deps) {
	const price = playCostOf(state, playerId, subject, deps);
	if (!price || price.current === price.printed) return null;
	const names = [];
	for (const { sourceInstanceId } of price.contributions) {
		if (sourceInstanceId === subject) continue;
		const name = faceUpName(state, sourceInstanceId);
		if (name && !names.includes(name)) names.push(name);
	}
	return `${names.length > 0 ? `${names.join(", ")}: ` : ""}${price.printed} → ${price.current}`;
}
/** The three typed requirements. `generic` takes any icon, `wild` pays any type. */
var TYPED = [
	"physical",
	"mental",
	"energy"
];
/**
* Typed requirements the selection doesn't cover yet, counting wild toward any
* of them. This is an *advisory* count for the bar — the engine decides whether
* a payment works, and a wild spent against one requirement here may be
* assigned differently when `applyCommand` actually resolves it.
*/
function outstandingTypes(query, picked, byOption) {
	const pools = picked.flatMap((optionId) => {
		const source = byOption.get(optionId);
		return source ? [source.pool] : [];
	});
	let wild = pools.reduce((total, pool) => total + pool.wild, 0);
	const short = [];
	for (const type of TYPED) {
		const need = query.requirement[type];
		if (need <= 0) continue;
		let missing = need - pools.reduce((total, pool) => total + pool[type], 0);
		if (missing > 0) {
			const covered = Math.min(missing, wild);
			wild -= covered;
			missing -= covered;
		}
		if (missing > 0) short.push(`${missing} ${type}`);
	}
	return short;
}
var poolTotal = (pool) => pool ? Object.values(pool).reduce((total, count) => total + count, 0) : 0;
export { actionAbilityCost as _, paymentView as a, mergedCostSelection as b, sourceTagText as c, togglePayment as d, consentHelpersOf as f, withEntryPayers as g, withCostHelpAnswers as h, isCompactTag as i, spentTagText as l, costPartDid as m, beginPayment as n, setPaymentX as o, costHelpPromptsFor as p, cardTapOption as r, sourceCardsOf as s, allianceHelpersOf as t, toggleCostReduction as u, costChoicePromptFor as v, costChoiceTitle as y };
