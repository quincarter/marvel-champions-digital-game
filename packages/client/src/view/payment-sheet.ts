/**
 * The payment sheet's two answers, kept apart (a `payForCard` / `payForAbility` choice raised inside a timing window).
 *
 * The engine reads "pay too little" as "decline" (`engine/src/resolve/window.ts#payWindowAbility`), so a Confirm
 * pressed with too few cards picked used to answer the question with a silent no. This model separates them: Confirm
 * is live only when the engine would actually take the payment, and says what is still missing; declining is its own
 * control with its own name. Whether a selection pays is judged by the engine (a dry run of the same `resolveChoice`
 * command, the way `discard-choice-model.ts` probes), never recounted here; the count in the label is only a
 * best-effort tally for the words.
 */

import {
  applyCommand,
  cardOf,
  combineRequirements,
  handCardResources,
  locateCard,
  paymentOptionsPool,
  poolTotal,
  spendPays,
  type EngineDeps,
  type GameState,
  type InstanceId,
  type PendingChoice,
  type ResourceRequirement,
} from "@mc/engine";
import { cardName } from "./names-shown.js";
import { t } from "../i18n/translate.js";

export interface PaymentSheetView {
  /** What the prompt asks the player to pay. */
  readonly cost: number;
  /** Resources the picks add up to (a tally for the words; the engine decides whether it is enough). */
  readonly paid: number;
  /** True when the engine would take this exact selection as a payment. */
  readonly canConfirm: boolean;
  /** "Pay 2", or "Pay 2 more" while short. */
  readonly confirmLabel: string;
  /** The separate way out: not paying means not using it. */
  readonly declineLabel: string;
  /** Set for a chosen-size cost: "Pay 1 to 3. Up to 3 are spent; extra is overpaid." (selecting more than max is fine). */
  readonly note: string | null;
}

/**
 * The line under a chosen-size cost's title (`chosenResources`, wave 8 row 78): the selection is not capped at `max`;
 * `max` are spent and anything beyond is overpaid. Null for a fixed-size payment.
 */
export function chosenResourcesNoteOf(prompt: PendingChoice["prompt"]): string | null {
  if (prompt.kind !== "payForAbility" || !prompt.chosenResources) return null;
  const { min, max } = prompt.chosenResources;
  const range = min === max ? `${max}` : t("payNote.range", { min, max });
  return t("payNote.chosen", { range, max });
}

export const isPaymentSheet = (choice: Pick<PendingChoice, "prompt">): boolean =>
  choice.prompt.kind === "payForCard" ||
  choice.prompt.kind === "payForAbility" ||
  (choice.prompt.kind === "spendResources" && choice.prompt.required === true);

/** The total of a payment requirement (a tally for the words). */
const requirementTotal = (requirement: ResourceRequirement): number =>
  (requirement.generic ?? 0) +
  (requirement.physical ?? 0) +
  (requirement.mental ?? 0) +
  (requirement.energy ?? 0) +
  (requirement.wild ?? 0);

/**
 * The card a required payment is for, read off the effects frame that asked (`_play.card`, `playFromHand.mustPay`):
 * "Alluring Call" and "Trance of Greed" make the player play a card, and this is that card.
 */
export const playedCardOf = (state: GameState, choice: PendingChoice): InstanceId | null =>
  boundCard(state, choice, "_play.card");

/** The card whose Action an effect has the player use (`_use.card`), which its cost is priced for. */
export const usedCardOf = (state: GameState, choice: PendingChoice): InstanceId | null =>
  boundCard(state, choice, "_use.card");

function boundCard(state: GameState, choice: PendingChoice, binding: string): InstanceId | null {
  const frame = choice.frameId === null ? undefined : state.stack?.find((entry) => entry.frameId === choice.frameId);
  return (frame && "bindings" in frame ? frame.bindings[binding]?.[0] : undefined) ?? null;
}

/**
 * The line a required payment (`spendResources` with `required`, a `mustPay` play) shows under its title: the card
 * has to be played, so the sheet says so in a few words and has no way to skip it. The full text stays in Inspect.
 */
export function requiredPaymentNoteOf(state: GameState, choice: PendingChoice): string | null {
  if (choice.prompt.kind !== "spendResources") return null;
  const card = playedCardOf(state, choice);
  if (choice.prompt.required !== true) return card ? skippablePlayNoteOf(state, choice, card) : null;
  return card ? t("payNote.must", { card: cardName(state, card) }) : t("payNote.mustThis");
}

/**
 * The line a play's payment shows when it may be skipped (Team-Building Exercise): a payment that falls short plays
 * nothing and the card that asked has already been used, so that is said before the player commits (issue #569).
 */
export function skippablePlayNoteOf(state: GameState, choice: PendingChoice, card: InstanceId): string {
  const frame = choice.frameId === null ? undefined : state.stack?.find((entry) => entry.frameId === choice.frameId);
  const source = frame && "selfInstanceId" in frame ? frame.selfInstanceId : null;
  const used = source !== null && cardOf(state, source) && state.instances[source]?.exhausted === true;
  const name = cardName(state, card);
  return used
    ? t("payNote.orExhausted", { card: name, source: cardName(state, source) })
    : t("payNote.card", { card: name });
}

export function paymentSheetView(
  state: GameState,
  choice: PendingChoice,
  selected: readonly string[],
  deps: EngineDeps,
): PaymentSheetView | null {
  const { prompt } = choice;
  if (prompt.kind === "spendResources" && prompt.required === true) {
    return requiredPaymentView(state, choice, prompt.requirement, selected, deps);
  }
  // Issue #1235 (owner ruling B): a resource ability's cost failed and the payment is short; pay the rest or decline.
  if (prompt.kind === "spendResources" && prompt.shortfall) {
    const { payingFor } = prompt.shortfall;
    // Priced against the card paid for, as the engine prices the answer ("while paying for X" resources).
    const view = requiredPaymentView(state, choice, prompt.requirement, selected, deps, payingFor);
    const canConfirm = selected.length > 0 && coversShortfall(choice, selected, state, deps);
    return {
      ...view,
      canConfirm,
      confirmLabel: canConfirm
        ? t("shortfall.pay", { count: view.cost })
        : t("shortfall.payMore", { count: Math.max(1, view.cost - view.paid) }),
      note: payingFor ? t("shortfall.noteCard", { card: cardName(state, payingFor) }) : t("shortfall.noteAbility"),
      declineLabel: payingFor ? t("shortfall.declineCard") : t("shortfall.declineAbility"),
    };
  }
  if (prompt.kind === "spendResources") {
    // A used Action's cost may have a rule the prompt does not carry: the engine alone judges it.
    if (prompt.formChangeCost || usedCardOf(state, choice)) return null;
    const card = playedCardOf(state, choice);
    if (!card) return spendView(state, choice, prompt, selected, deps);
    return {
      ...requiredPaymentView(state, choice, prompt.requirement, selected, deps),
      declineLabel: t("shortfall.declineCard"),
    };
  }
  if (prompt.kind !== "payForCard" && prompt.kind !== "payForAbility") return null;
  // Another player's hand card spent for this one (an alliance helper's, The Defenders, Everyday Hero) is priced as its
  // holder's, as the engine prices and pays it ("each Defender character you control" is that player's).
  const holderOf = (id: InstanceId) => {
    const at = locateCard(state, id);
    return at?.kind === "hand" ? at.playerId : choice.playerId;
  };
  let paid = 0;
  for (const optionId of selected) {
    const option = choice.options.find((candidate) => candidate.optionId === optionId);
    if (!option) continue;
    // A hand card spent with its own ability is worth what the engine says: the card and what the ability generates.
    const spent =
      option.ref.kind === "ability" && optionId.startsWith("hand:")
        ? paymentOptionsPool(state, deps, choice.playerId, [optionId], prompt.instanceId)
        : null;
    paid += spent
      ? poolTotal(spent)
      : option.ref.kind === "card"
        ? poolTotal(
            handCardResources(state, deps, option.ref.instanceId, holderOf(option.ref.instanceId), prompt.instanceId),
          )
        : 1;
  }
  const canConfirm = selected.length > 0 && pays(state, choice, selected, deps);
  const chosen = prompt.kind === "payForAbility" ? prompt.chosenResources : undefined;
  // A chosen-size cost has `cost` 0 and a floor of `min`; more than `max` is overpaid, never blocked.
  const needed = chosen ? chosen.min : prompt.cost;
  const missing = Math.max(1, needed - paid);
  return {
    note: chosenResourcesNoteOf(prompt),
    cost: prompt.cost,
    paid,
    canConfirm,
    confirmLabel: canConfirm
      ? chosen
        ? paid > chosen.max
          ? t("choice.payOverpay", { count: chosen.max, over: paid - chosen.max })
          : t("shortfall.pay", { count: Math.max(paid, 1) })
        : prompt.cost > 0
          ? t("shortfall.pay", { count: prompt.cost })
          : t("choice.pay")
      : t("shortfall.payMore", { count: missing }),
    declineLabel: t(prompt.kind === "payForCard" ? "shortfall.declineCard" : "choice.dontUse"),
  };
}

/**
 * A payment nobody may skip: Confirm is live only when the engine would take the selection (it refuses a short or
 * empty one), and says what is still missing. There is no decline: `canDeclineChoice` is false for it (`minSelections`
 * is the cheapest full payment) and `declineLabel` is never drawn.
 */
function requiredPaymentView(
  state: GameState,
  choice: PendingChoice,
  requirement: ResourceRequirement,
  selected: readonly string[],
  deps: EngineDeps,
  /** The card the payment is for, when the choice names it (a shortfall's) rather than its frame binding it. */
  payingFor?: InstanceId | null,
): PaymentSheetView {
  const cost = requirementTotal(requirement);
  const card = payingFor !== undefined ? payingFor : playedCardOf(state, choice);
  const pool = paymentOptionsPool(state, deps, choice.playerId, selected, card);
  const paid = pool ? poolTotal(pool) : selected.length;
  const canConfirm = selected.length > 0 && pays(state, choice, selected, deps, card);
  return {
    note: requiredPaymentNoteOf(state, choice),
    cost,
    paid,
    canConfirm,
    confirmLabel: canConfirm
      ? t("shortfall.pay", { count: cost })
      : t("shortfall.payMore", { count: Math.max(1, cost - paid) }),
    declineLabel: "",
  };
}

/**
 * "Either spend [energy][mental][physical] resources or …" (Sonic Boom, `core` 01123): a spend that falls short spends
 * nothing and takes the other way, so Confirm waits for the picks to pay. The rule is the engine's own for this answer
 * (`executeSpendResources`: `spendPays`).
 */
function spendView(
  state: GameState,
  choice: PendingChoice,
  prompt: Extract<PendingChoice["prompt"], { kind: "spendResources" }>,
  selected: readonly string[],
  deps: EngineDeps,
): PaymentSheetView {
  const cost = requirementTotal(prompt.requirement);
  const pool = paymentOptionsPool(state, deps, choice.playerId, selected, null);
  const paid = pool ? poolTotal(pool) : 0;
  const canConfirm =
    selected.length > 0 &&
    pool !== null &&
    spendPays(pool, combineRequirements(prompt.requirement, 0), prompt.distinctTypes ?? 0);
  return {
    note: null,
    cost,
    paid,
    canConfirm,
    confirmLabel: canConfirm
      ? t("shortfall.pay", { count: cost })
      : t("shortfall.payMore", { count: Math.max(1, cost - paid) }),
    declineLabel: "",
  };
}

/** The engine's own verdict on a shortfall payment: it covers when the engine says the shortfall was covered. */
function coversShortfall(
  choice: PendingChoice,
  selected: readonly string[],
  state: GameState,
  deps: EngineDeps,
): boolean {
  const result = applyCommand(
    state,
    { type: "resolveChoice", playerId: choice.playerId, choiceId: choice.choiceId, selectedOptionIds: selected },
    deps,
  );
  return result.ok && result.events.some((event) => event.type === "paymentShortfallSettled" && event.covered);
}

/**
 * The engine's own verdict: a payment that pays changes the table; an under-payment only closes the question. For a
 * play (`played`) the card itself has to move: the effect carries on after a refused payment and may change the table
 * by itself (Squared Off is discarded, The Bifrost shuffles).
 */
function pays(
  state: GameState,
  choice: PendingChoice,
  selected: readonly string[],
  deps: EngineDeps,
  played: InstanceId | null = null,
): boolean {
  const result = applyCommand(
    state,
    { type: "resolveChoice", playerId: choice.playerId, choiceId: choice.choiceId, selectedOptionIds: selected },
    deps,
  );
  if (!result.ok) return false;
  if (played) return JSON.stringify(locateCard(result.state, played)) !== JSON.stringify(locateCard(state, played));
  // A payment of resource abilities alone may leave the table as it was: Symbiotic Bond's "Take 1 damage →" cost opens
  // a "would take damage" window (Wiggle Room in hand) before the damage lands (issue #1293). The resources it
  // generated say the payment was taken; a refused one generates nothing.
  return (
    result.events.some((event) => event.type === "resourcesGenerated" && event.playerId === choice.playerId) ||
    JSON.stringify(result.state.players) !== JSON.stringify(state.players) ||
    JSON.stringify(result.state.instances) !== JSON.stringify(state.instances)
  );
}
