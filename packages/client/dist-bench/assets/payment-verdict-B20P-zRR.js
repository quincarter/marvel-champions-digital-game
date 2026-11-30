import { U as cardOf, Xn as activeAbilityRefs, ii as tryPayment, si as applyCommand, sr as controllerOf, tr as cardsInPlay, wr as matchesQuery } from "./setup-DwgtlrGq.js";
import "./src-Bd5ah3Vu.js";
import { n as faceUpName } from "./names-Bs13_Idf.js";
// src/view/cost-reduction-model.ts
/**
* Every `playCostReduction` ability the player controls that could apply to playing `cardInstanceId` from hand.
* Empty for anything other than a card actually in that player's hand (`fromHand` is the overwhelmingly common
* shape and the only one printed in cycle 2; a reduction with no `fromHand` restriction is still offered for a
* card elsewhere, since nothing in the pool needs that narrowed).
*/
function costReductionOptionsFor(state, playerId, cardInstanceId, deps) {
	if (!cardOf(state, cardInstanceId)) return [];
	const options = [];
	for (const instanceId of cardsInPlay(state)) {
		if (controllerOf(state, instanceId) !== playerId) continue;
		for (const ref of activeAbilityRefs(state, instanceId, deps)) {
			const reduction = deps.abilities[ref.id]?.playCostReduction;
			if (!reduction) continue;
			if (reduction.cards) {
				const context = {
					selfInstanceId: instanceId,
					controllerId: playerId,
					event: null,
					bindings: {},
					deps
				};
				if (!matchesQuery(state, cardInstanceId, reduction.cards, context)) continue;
			}
			options.push({
				instanceId,
				abilityId: ref.id,
				amount: reduction.amount,
				label: faceUpName(state, instanceId) ?? "this ability"
			});
		}
	}
	return options;
}
/** How much a set of chosen reductions takes off the price, in total. */
function costReductionTotal(reductions, deps) {
	return reductions.reduce((total, { abilityId }) => total + (deps.abilities[abilityId]?.playCostReduction?.amount ?? 0), 0);
}
/**
* Reconstructs a `Payment[]` from picked option ids using `PaymentSource.optionId`'s own documented shape
* (`"hand:<id>"` for a hand card, `"ability:<id>:<abilityId>"` for a resource ability, with `PaymentSource.costChoices`
* for the cards its own cost picks) — the same format `paymentsFromOptionIds` parses engine-side, read here rather than
* re-derived, since the id already carries everything a `Payment` needs once matched back to its source.
*/
function paymentsFromPicked(picked, sources) {
	const byOption = new Map(sources.map((source) => [source.optionId, source]));
	const payments = [];
	for (const optionId of picked) {
		const source = byOption.get(optionId);
		if (!source) continue;
		if (source.kind === "resourceAbility" && source.spendsHandCard) {
			const spentAbility = optionId.split("@")[0]?.split(":")[2];
			if (!spentAbility) continue;
			payments.push({
				fromHand: source.instanceId,
				whenSpent: {
					abilityId: spentAbility,
					...source.costChoices ? { costChoices: source.costChoices } : {},
					...source.costSelection ? { costSelection: source.costSelection } : {}
				}
			});
			continue;
		}
		if (source.kind === "handCard") {
			payments.push({ fromHand: source.instanceId });
			continue;
		}
		const abilityId = optionId.split("@")[0]?.split(":")[2];
		const costChoices = {
			...source.costChoices ? { costChoices: source.costChoices } : {},
			...source.costSelection ? { costSelection: source.costSelection } : {}
		};
		if (abilityId) payments.push({ ability: {
			instanceId: source.instanceId,
			abilityId,
			...costChoices
		} });
	}
	return payments;
}
/**
* Builds a `playCard` command that names the chosen reductions and asks the engine to judge it — the reduced-price
* analog of `tryPayment` (which knows nothing about a reduction, since none is named on the base command it
* builds). `subjectTarget`/`controllerId`/`costSelection` are the same picks `PaymentState` already carries;
* `costChoices` is the player's own picks of cards in play (`view/in-play-cost-choice.ts`) when they made any, and
* otherwise the engine's own default.
*/
function tryReducedPlay(state, playerId, cardInstanceId, picked, sources, reductions, deps, target, controllerId, costSelection, costChoices, abilityId, x) {
	const command = {
		type: "playCard",
		playerId,
		cardInstanceId,
		payment: paymentsFromPicked(picked, sources),
		attachToInstanceId: target,
		...controllerId ? { controllerId } : {},
		...costSelection ? { costSelection } : {},
		...costChoices ? { costChoices } : {},
		...abilityId ? { abilityId } : {},
		...x !== void 0 && x > 0 ? { x } : {},
		costReductionAbilities: reductions
	};
	const result = applyCommand(state, command, deps);
	return result.ok ? {
		ok: true,
		command
	} : {
		ok: false,
		reason: result.error.code,
		message: result.error.message
	};
}
// src/view/payment-verdict.ts
var paymentContext = (target, controllerId, costSelection, costChoices, abilityId, into, x) => ({
	target,
	...x !== void 0 ? { x } : {},
	...controllerId ? { controllerId } : {},
	...costSelection ? { costSelection } : {},
	...costChoices ? { costChoices } : {},
	...abilityId ? { abilityId } : {},
	...into !== void 0 ? { into } : {}
});
function judgePayment(state, playerId, payment, deps) {
	const { action, query, picked } = payment;
	const attemptWith = (ids) => action.kind === "playCard" && payment.reductions.length > 0 ? tryReducedPlay(state, playerId, action.instanceId, ids, query.sources, payment.reductions, deps, payment.target, payment.controllerId ?? null, payment.costSelection, payment.costChoices, payment.abilityId, payment.x) : tryPayment(state, playerId, action, ids, paymentContext(payment.target, payment.controllerId, payment.costSelection, payment.costChoices, payment.abilityId, payment.into, payment.x), deps);
	const attempt = attemptWith(picked);
	const overpayOnly = new Set(query.sources.filter((source) => source.overpayOnly).map((source) => source.optionId));
	const counted = picked.filter((id) => !overpayOnly.has(id));
	const covered = counted.length === picked.length ? attempt.ok : attemptWith(counted).ok;
	return {
		command: attempt.ok ? attempt.command : null,
		blockedBy: attempt.ok ? null : attempt.message,
		covered
	};
}
export { costReductionTotal as i, paymentContext as n, costReductionOptionsFor as r, judgePayment as t };
