// src/view/choice-focus.ts
/**
* The order a card choice draws its options in: the picked row first, in pick
* order, then the unpicked stack in the engine's order — `ChoiceOverlay`'s two
* rows, read left to right and top to bottom.
*/
function cardChoiceDisplayOrder(options, selected) {
	const offered = new Set(options.map((option) => option.optionId));
	return [...selected.filter((optionId) => offered.has(optionId)), ...options.map((option) => option.optionId).filter((optionId) => !selected.includes(optionId))];
}
/**
* The sheet's route, given the option ids in the order they are drawn. Confirm
* takes focus even while it can't be pressed, for the same reason the Board's
* unusable buttons do: "choose 2 to continue" is on it.
*/
function choiceFocusOrder(shownOptionIds, canDecline) {
	return [
		...shownOptionIds.map((optionId) => ({
			kind: "option",
			optionId
		})),
		{ kind: "confirm" },
		...canDecline ? [{ kind: "decline" }] : []
	];
}
/**
* What a freshly opened choice starts with selected. A lone option ("Trigger an ability? · Backflip", "Choose a
* target · The Break-In!") starts picked, so the sheet reads as the yes/no question it is: Confirm takes it, Decline
* doesn't. Anything with more than one option starts empty — picking is the question.
*
* A discard or a payment is never a yes/no: nothing optional starts picked ("you may discard any number" with one
* card in hand must not start with that card thrown away). Only an amount the rules force, with no choice left in
* it (every card must go), starts picked.
*/
function initialChoiceSelection(choice) {
	if (choice.prompt && NEVER_PRESELECTED.has(choice.prompt.kind)) return (choice.minSelections ?? 0) > 0 && choice.minSelections === choice.options.length ? choice.options.map((option) => option.optionId) : [];
	const [only] = choice.options;
	return choice.options.length === 1 && choice.maxSelections >= 1 && only ? [only.optionId] : [];
}
var NEVER_PRESELECTED = /* @__PURE__ */ new Set([
	"spendResources",
	"discardDownToHandSize",
	"discardOverAllyLimit",
	"discardOverPlayerSideSchemeLimit",
	"discardRestricted",
	"payForCard",
	"payForAbility"
]);
/**
* A choice whose only legal answer is the empty one: nothing can be picked, the options are there to be *seen*
* (`ChoicePrompt lookAt`, "look at the top card of any deck"). The sheet shows them and answers with a single
* "Done" — no Decline, since there is nothing to decline.
*/
var isAcknowledgeOnly = (choice) => choice.maxSelections === 0;
/**
* True when the sheet offers Decline: picking nothing is legal, and picking something is too. A window's payment
* (`payForAbility` / `payForCard`) declines by paying nothing, so it keeps its Decline even with nothing to pick:
* its Confirm needs a payment, and without Decline the sheet had no way forward (issue #654, Machine Man with an
* empty hand).
*/
var canDeclineChoice = (choice) => choice.minSelections === 0 && (!isAcknowledgeOnly(choice) || choice.prompt?.kind === "payForAbility" || choice.prompt?.kind === "payForCard");
/** The commit button's label: "Done" for an acknowledge-only sheet, "Confirm" for a decision. */
var commitLabelOf = (choice) => isAcknowledgeOnly(choice) ? "Done" : "Confirm";
/**
* The fewest picks Confirm needs. When declining is legal the sheet already has
* a Decline button for "none", so Confirm with nothing picked is the same answer
* wearing the wrong label — and read in play as a Confirm that did nothing.
* An acknowledge-only sheet has no Decline, and its "Done" needs nothing picked.
*/
function confirmMinimum(choice) {
	if (isAcknowledgeOnly(choice)) return 0;
	return choice.minSelections === 0 && choice.options.length > 0 ? 1 : choice.minSelections;
}
/**
* The picks after pressing `optionId`: a picked option is dropped, a single pick is replaced, and otherwise the option
* joins the end while there is room. For an `ordered` choice the list's order is the answer's order, so the n-th press
* is the n-th to resolve (the sheet's number chips read this list).
*/
function toggledSelection(selected, optionId, max) {
	if (selected.includes(optionId)) return selected.filter((id) => id !== optionId);
	if (max === 1) return [optionId];
	return selected.length < max ? [...selected, optionId] : selected;
}
/** True when Confirm can be pressed with `selectedCount` picks. */
function canConfirmChoice(choice, selectedCount) {
	return selectedCount >= confirmMinimum(choice) && selectedCount <= choice.maxSelections;
}
/** One string per focusable thing on the sheet, so a rect can be looked up by what it is. */
var choiceFocusKey = (target) => target.kind === "option" ? `option:${target.optionId}` : target.kind === "report" ? `report:${target.control}` : target.kind;
/** True when two targets name the same thing, so focus survives a rebuild — and a card moving between rows. */
var sameChoiceTarget = (a, b) => a !== null && b !== null && choiceFocusKey(a) === choiceFocusKey(b);
export { choiceFocusOrder as a, initialChoiceSelection as c, toggledSelection as d, choiceFocusKey as i, isAcknowledgeOnly as l, canDeclineChoice as n, commitLabelOf as o, cardChoiceDisplayOrder as r, confirmMinimum as s, canConfirmChoice as t, sameChoiceTarget as u };
