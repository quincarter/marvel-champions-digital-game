/**
 * Paying for a card, as the player's own decision.
 *
 * Until now the client played a card with whatever payment the engine happened
 * to find first (`LegalAction.example`). That is a legal payment, but it is not
 * the player's — spending the wrong card is how you lose a turn two rounds
 * later, and choosing what to spend is a real part of the game.
 *
 * The design makes this a *mode over the hand*, not a dialog (`Board - Phone`:
 * a red bar reading "PAYING 1 / 3 — Photon Blast → Klaw. Tap cards to spend."
 * above a hand whose cards you tap). So this module is the state of that mode,
 * and the Board draws it.
 *
 * Every judgement belongs to the engine: `paymentFor` says what may be spent
 * and what it is worth, and `tryPayment` is the only thing that decides whether
 * a selection is enough. This model counts pips for the bar and nothing else.
 */

import { en } from "../i18n/en.js";
import { listAnd, t, type MessageKey } from "../i18n/translate.js";
import type { AbilityId, ResourceIconType } from "@mc/content";
import {
  addPools,
  cardOf,
  controllerOf,
  doubledPaymentSource,
  EMPTY_POOL,
  locateCard,
  minimumChosenX,
  mostSpendableX,
  paymentFor,
  paymentSourceWith,
  playCostOf,
  searchFindableIfSpent,
  sizedAtX,
  type AbilityCost,
  type ActionRef,
  type Command,
  type CostChoices,
  type CostSelection,
  type EngineDeps,
  type GameState,
  type InstanceId,
  type PaymentQuery,
  type PaymentSource,
  type PlayerId,
  type ResolvedRequirement,
  type ResourcePool,
  withSpentX,
} from "@mc/engine";
import { costReductionOptionsFor, costReductionTotal, type CostReductionOption } from "./cost-reduction-model.js";
import { actionAbilityCost } from "./cost-choice-model.js";
import { costHelpLines } from "./cost-help-model.js";
import { faceUpName } from "./names.js";
import { artLanguageNow } from "../art/art-source.js";
import { overpayHint, type OverpayHint } from "./overpay-hint.js";
import { cardName, nameShown } from "./names-shown.js";
import { judgePayment, paymentContext, type OverpaidAmount, type PaymentVerdict } from "./payment-verdict.js";
import { notForReason } from "./resource-limit.js";
import type { OwedResource } from "./owed-resources-text.js";

export interface PaymentState {
  readonly action: ActionRef;
  /** The target already chosen for the action, if it needed one. */
  readonly target: InstanceId | null;
  /** The seat a "play under any player's control" card was sent to, when it isn't the payer's own. */
  readonly controllerId?: PlayerId | null;
  /**
   * The either/or branch and "up to N" counter count, made up front like every other cost pick
   * (docs/phase7-wave3.md §3.32, §3.36) — chosen before payment opens (`view/cost-choice-model.ts`), since it can
   * change what `query` even offers (an either/or branch's own components, an "up to N" cost's own size).
   */
  readonly costSelection?: CostSelection;
  /**
   * The cards in play the player picked to pay the cost (`view/in-play-cost-choice.ts`): "these two allies". Sent in
   * the command in place of the engine's own default picks, which are only the first `min` candidates.
   */
  readonly costChoices?: CostChoices;
  /** The Action ability of a several-ability event the player chose (RRG 1.8 "Event", p. 18); each has its own cost. */
  readonly abilityId?: AbilityId;
  /**
   * The X the player named for a card printed with an X cost (`specialCost: "X"`), and the range the picker offers: from
   * the engine's least (`minimumChosenX`) up to the most the player could pay for right now. Absent for every other
   * action. `query` is always the one priced at this X.
   */
  readonly x?: number;
  readonly xRange?: { readonly min: number; readonly max: number };
  /** The scenario play area an ally is played into (`view/play-destination.ts`); absent: the player's own area. */
  readonly into?: string;
  /** Why the play can only go to `into` ("Only payable at the mission"): the price note's words in place of the usual one. */
  readonly destinationNote?: string;
  /** A basic thwart the player chose to make with ATK (The Red House, `view/thwart-stat-choice.ts`), sent with the payment. */
  readonly useAtk?: true;
  /**
   * The cards in hand the card's own search (Dynamic Duo: "Search your deck and discard pile for a Team-Up card") would
   * find only once spent to pay, when it finds nothing as things stand (`searchFindableIfSpent`, issue #966). A card
   * paid for is discarded before its effect resolves (RRG 1.8 "Event", p. 18; play sequence, p. 24), so the search then
   * finds it; the bar says so. Absent when the search finds something already, or the card has none.
   */
  readonly searchFindable?: readonly InstanceId[];
  readonly query: PaymentQuery;
  /** Option ids picked so far, in the order they were picked. */
  readonly picked: readonly string[];
  /**
   * `playCostReduction` abilities named on this play (docs/phase7-wave3.md §3.20; Star-Lord's "What could go
   * wrong?") — opted into here, not guessed, since spending an interrupt's own cost (dealing yourself a facedown
   * encounter card) is a real decision the player makes, not a free saving the game applies on its own. Empty for
   * every action but `playCard`.
   */
  readonly reductions: readonly { readonly instanceId: InstanceId; readonly abilityId: AbilityId }[];
}

/**
 * One source, as `PaymentView.sources` lists it: everything `PaymentSource`
 * already carries (`instanceId`, `kind`, `pool`, ...) plus whether it is
 * currently picked. `spendable`/`spent` (below) split the same sources into
 * two maps keyed by instance id, which is what the hand already draws by; this
 * is the same information as one flat, ordered list, for a renderer that wants
 * every source as a card regardless of which zone it lives in — the gap the
 * two maps don't cover is a `"resourceAbility"` source (Aunt May, Genius, a
 * resource ability on a card already in play), which is not a hand card at
 * all and so never appears in anything keyed only to the hand.
 */
export interface PaymentSourceView extends PaymentSource {
  readonly spent: boolean;
  /** The card the tile shows (`pickedCardOf`). Absent when that is the source's own card. */
  readonly pickedCard?: InstanceId;
  /** `pickedCard` is tucked under a card, so it is not in play (Jet Belt's cost, under Ionic Physiology). */
  readonly pickedTucked?: boolean;
  /**
   * Another player's hand card offered toward an alliance card (RRG 1.8 "Alliance", p. 6): the hero name of the
   * hand it sits in, so the strip can say whose card it is. Null for the payer's own cards and for resource
   * abilities.
   */
  readonly helperName: string | null;
  /**
   * What the source's own cost takes, in words, from the amount it carries (`PaymentSource.costSelection`): "take 2
   * damage" on Energy Siphon spent from the hand (one source per amount the engine allows), "remove 2 threat". Null for
   * a source with no chosen amount. The tile says it so the amount is read before the card is spent.
   */
  readonly amountNote: string | null;
  /**
   * Where a picked hand card falls in the order its discard pile receives the payment, from 1: the cards go one at a
   * time in the order they were picked, so the last one ends on top (RRG 1.8 "Discard", p. 16: the player chooses the
   * order of cards a singular effect discards; `payPayment` discards in payment order). Counted per discard pile, since
   * an alliance helper's card goes to its owner's pile. Null for a card not picked, and for a resource ability, which
   * discards nothing.
   */
  readonly discardOrder: number | null;
  /**
   * The last picked card for its discard pile: the one left on top once the payment is made, which is what "the top
   * card of your discard pile" reads next (Pepper Potts, FAQ "Pepper Potts (#33)", RRG 1.8 p. 57).
   */
  readonly onTop: boolean;
  /**
   * The name of the card being paid for, when that card is itself discarded after it resolves and so lands on top of
   * this card's pile: this is the last card picked for the pile, so it ends second, under that card. An event is
   * discarded once its effects resolve (RRG 1.8 "Event", p. 18), after the payment went to the pile. Null for every
   * other source; such a card is never also `onTop`.
   */
  readonly underSubject: string | null;
  /**
   * What the order means for this card, in one note: set on the card tagged "on top" or "under <card>" only. The bar
   * shows it where there is no hover (a touch layout), and a hover shows it on the card.
   */
  readonly orderNote: string | null;
  /**
   * Why this source cannot be picked yet, or null. A resource that can only be overpaid (`overpayOnly`: Mr.
   * Hollywood) never makes the payment covered, so it is held until the rest of the picks cover the cost by themselves.
   */
  readonly lockedReason: string | null;
  /**
   * A resource ability that can't pay for this card because it pays only for another kind of card (the engine's
   * `PaymentQuery.notForThisCard`: Finesse while paying for a hero card). Never in `sources`; shown in the strip,
   * washed out and locked, with `lockedReason` saying what it pays for (issue #292). Tapping it opens its card.
   */
  readonly notFor?: true;
  /**
   * This tile is a card in play that a hand card's "When you spend this card, exhaust up to 3 … → generate …" cost can
   * exhaust (Organizational Support, issue #326), not an engine option: `instanceId` is the card to exhaust, `pool`
   * what exhausting it adds, `spent` whether the hand card's picked way exhausts it. The engine lists one option per
   * set of cards (`exhaustPickOptionId` maps a tap back to one); the strip shows one tile per card instead.
   */
  readonly exhaustFor?: InstanceId;
  /**
   * What spending this resource ability does to a counter pile, "Web-Shooter 2 → 1": the card the cost removes counters
   * from, and its count before and after this use (`counterNoteOf`). Null for a source whose cost removes no fixed
   * number of counters, and for a hand card.
   */
  readonly counterNote: string | null;
}

/** The stepper beside the requirement: the chosen X and the range the engine allows right now. */
export interface XPicker {
  readonly value: number;
  readonly min: number;
  readonly max: number;
  /** The words a screen reader and the focus label use: "X: 2 (1 to 3)". */
  readonly label: string;
}

export interface PaymentView {
  /** "Photon Blast → Klaw", for the bar's one line of prose. */
  readonly headline: string;
  /**
   * The card being paid for. It is never one of its own sources, but it is the
   * subject of the whole mode — the design rings it rather than dimming it.
   *
   * This is an id, not a name, on purpose: `cardOf`/`artFor` turn it into the
   * same art a hand or play-area card renders with, so the mode can show the
   * card itself rather than repeat its name in prose. For a `playCard` action
   * the subject is in the hand the board already draws and can be tagged in
   * place; for a `useAbility` action it is a card already in play (e.g. Iron
   * Man's identity ability), outside the hand fan entirely, so nothing tags it
   * today unless the board also renders a small thumbnail for it — the change
   * this file's owner cannot make (`scenes/board.ts`).
   */
  readonly subject: InstanceId | null;
  /** Resources the picked sources add up to. The bar's numerator. */
  readonly paid: number;
  /** The least that pays: what the action costs, with the smallest X or chosen size it may be paid with. */
  readonly required: number;
  /** The player chooses how much to spend ("spend X", "spend up to 2"): `required` is only the least of it. */
  readonly choosesSpend: boolean;
  /** `required` by type, after any named cost reduction: what a different selection would have to cover. */
  readonly requirement: ResolvedRequirement;
  /**
   * The denominator as the bar prints it: `required`, or a range when the player chooses how many to spend ("spend up
   * to 2 resources": "1–2"), where `required` alone read "PAYING 0 / 0" (issue #174, Nebula's Ship).
   */
  readonly requiredLabel: string;
  /**
   * Why the denominator isn't the number printed on the card — "Steve Rogers: 3 → 2" — or null when it is.
   *
   * Without this the bar counts to a total nothing on the table explains, and the player is left to guess
   * whether the game is wrong or they have forgotten an ability. It names the source card wherever the engine
   * can attribute one; a pending "reduce the cost of your next card" effect has no source card, so that reads
   * as a bare reduction.
   */
  readonly priceNote: string | null;
  /** The card's search finds nothing unless a card in hand is spent to pay (`searchNoteOf`, issue #966). */
  readonly searchNote: string | null;
  /** Typed requirements still outstanding, by type. Empty when only generic is left. */
  readonly outstanding: readonly OwedResource[];
  /**
   * Sources that can still be tapped, by option id — not instance id: several options can come off one card (Sync
   * Ratio, `spdr` 31001a's own "exhaust an Interface upgrade you control" resource ability offers one option per
   * ready Interface, all naming the same SP//dr Suit `instanceId`, `resourceAbilityOptionId`), and keying by
   * instance id here collapsed them to whichever option the loop below saw last. `sources`/`tableSources` (below)
   * never had this gap — each is already a flat list of every option — but this map is what a renderer reaches for
   * to answer "is *this* one still spendable" without scanning the list.
   */
  readonly spendable: ReadonlyMap<string, PaymentSource>;
  /** Picked sources, by option id (see `spendable`'s own doc comment for why not instance id). */
  readonly spent: ReadonlyMap<string, PaymentSource>;
  /**
   * Every source the query offers, in the engine's own order, spendable and
   * spent alike, each carrying whether it is currently picked. This is
   * `spendable` and `spent` merged back into one list — for a renderer that
   * wants to lay out "what you can pay with" as a row of cards (a
   * `resourceAbility` source included) rather than reconstruct that list
   * from two maps keyed to the hand.
   */
  readonly sources: readonly PaymentSourceView[];
  /**
   * The sources that are not in the payer's hand — a resource ability on a card in play
   * (Peter Parker's Scientist, Pepper Potts), one per option since a card could offer two, and another player's
   * hand card offered toward an alliance card. The hand is the only zone visible on every layout, so the
   * payment strip draws these beside it; otherwise, on a phone, the one resource that makes a card affordable
   * can sit on a tab you aren't looking at, and a helper's hand is drawn nowhere at all.
   */
  readonly tableSources: readonly PaymentSourceView[];
  /**
   * Whether the card being paid for is in the payer's hand, where the board
   * already tags it. False for an ability on a card in play, which needs its
   * own thumbnail in the bar.
   */
  readonly subjectInHand: boolean;
  /**
   * What the picks generate beyond the cost, as a count: "Overpaid by 2" is the note the bar shows. Only while the
   * engine accepts the selection (a payment that does not cover the cost is not overpaid, it is short), and only for a
   * count of pips: which resources the card reads as paid and which as overpaid is the engine's, asked of the player
   * when it matters (`paidResourcesChosen`), so no type is named. 0 when nothing is over.
   */
  readonly overpaid: number;
  /** Why an overpay-only source (Mr. Hollywood) is held, with its name: "Mr. Hollywood: only to overpay…"; null when none is. */
  readonly lockedNote: string | null;
  /** The Pay button's words when nothing is picked on a play that costs nothing but could be overpaid; else null. */
  readonly payLabel: string | null;
  /** The order note of the picked card tagged "on top" or "under <card>" (`PaymentSourceView.orderNote`), or null. */
  readonly orderNote: string | null;
  /** "Overpaid by 2", or null: every resource past the cost. Left out where `overpayHint` counts the same number. */
  readonly overpaidNote: string | null;
  /**
   * What overpaying does for the card being paid for (`PaymentQuery.overpayCard`: the card played, or the one whose
   * printed cost this pays), from the start; null for a card that reads nothing overpaid.
   */
  readonly overpayHint: OverpayHint | null;
  /**
   * One line per other player whose hand cards the picks spend toward an alliance card: "Helped by Ana: 1 energy",
   * from the picked sources' own pools, then one per other player who pays a part of the cost in the user's place
   * ("Helped by Ana: the damage"; `cost-help-model.ts`). Empty for an ordinary payment.
   */
  readonly helperLines: readonly string[];
  /** One "Web-Shooter 2 → 1" per picked source whose cost removes counters (`PaymentSourceView.counterNote`). */
  readonly counterNotes: readonly string[];
  /**
   * The command to send, when the engine accepts this exact selection. Null
   * while it does not — with the engine's reason in `blockedBy`.
   */
  readonly command: Command | null;
  readonly blockedBy: string | null;
  /**
   * The engine is still judging these picks off the main thread (issue #258): `command` is null until the verdict
   * lands, and Pay waits for it rather than sending anything judged for older picks.
   */
  readonly judging: boolean;
  /**
   * Pay is drawn enabled: the engine accepts these picks or, while they are still being judged, it accepted the picks
   * before them, so the button doesn't flicker on every tap. Pressing it still waits for this selection's own verdict.
   */
  readonly payReady: boolean;
  /**
   * `playCostReduction` abilities the player could name on this play (docs/phase7-wave3.md §3.20), for a
   * "reduce the cost" toggle beside the bar. Empty for anything but `playCard`, and for a `playCard` with none in
   * play — the overwhelmingly common case, which draws nothing extra.
   */
  readonly costReductionOptions: readonly CostReductionOption[];
  /** The X picker ("X" with minus and plus) for a card printed with an X cost; null for every other payment. */
  readonly xPicker: XPicker | null;
  /** Which of `costReductionOptions` are currently named on the play. */
  readonly reductions: readonly { readonly instanceId: InstanceId; readonly abilityId: AbilityId }[];
}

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
export function beginPayment(
  state: GameState,
  playerId: PlayerId,
  action: ActionRef,
  target: InstanceId | null,
  deps: EngineDeps,
  controllerId: PlayerId | null = null,
  costSelection?: CostSelection,
  costChoices?: CostChoices,
  abilityId?: AbilityId,
  into?: string,
): PaymentState | null {
  const prints = printsXCost(state, action);
  const fewest = prints && action.kind === "playCard" ? minimumChosenX(state, deps, action.instanceId, abilityId) : 0;
  // "Remove all flame counters from X enemies →": the picks named X, so the pay step starts (and stays) at that X.
  const least = prints ? (xOfCountedPicks(state, deps, playerId, action, abilityId, costChoices, fewest) ?? fewest) : 0;
  const query = paymentFor(
    state,
    playerId,
    action,
    paymentContext(target, controllerId, costSelection, costChoices, abilityId, into, prints ? least : undefined),
    deps,
  );
  if (!query) return null;
  const range = prints
    ? {
        min: least,
        max: mostX(
          state,
          playerId,
          action,
          target,
          controllerId,
          costSelection,
          costChoices,
          abilityId,
          into,
          least,
          deps,
        ),
      }
    : null;
  return {
    action,
    target,
    controllerId,
    ...(costSelection ? { costSelection } : {}),
    ...(costChoices ? { costChoices } : {}),
    ...(abilityId ? { abilityId } : {}),
    ...(into !== undefined ? { into } : {}),
    ...(range ? { x: least, xRange: range } : {}),
    ...searchFindableOf(state, deps, playerId, action, abilityId, query),
    query,
    picked: [],
    reductions: [],
  };
}

function searchFindableOf(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  action: ActionRef,
  abilityId: AbilityId | undefined,
  query: PaymentQuery,
): { readonly searchFindable?: readonly InstanceId[] } {
  if (action.kind !== "playCard") return {};
  let answer: ReturnType<typeof searchFindableIfSpent>;
  try {
    answer = searchFindableIfSpent(state, deps, playerId, action.instanceId, abilityId);
  } catch {
    // Only a hint: a search the query cannot read here (a filter that reads a choice made during the effect) must
    // never stop the payment opening.
    return {};
  }
  // Only cards the payment can spend: a card the cost already claims, or one the payment does not offer, has no tile.
  const offered = new Set(query.sources.flatMap((source) => spentHandCardOf(source) ?? []));
  const findable = answer.findableIfSpent.filter((id) => offered.has(id));
  return answer.found || findable.length === 0 ? {} : { searchFindable: findable };
}

/** The hand card a source spends: a plain hand card, or one spent through its own ability ("When you spend this card"). */
const spentHandCardOf = (source: PaymentSource): InstanceId | null =>
  source.kind === "handCard" || (source.kind === "resourceAbility" && source.spendsHandCard) ? source.instanceId : null;

/**
 * "Swarm Tactics is in your hand: pay with it so Dynamic Duo can find it" (issue #966), while no card the search would
 * find is picked to pay. Null once one is, or when the play has no such search.
 */
export function searchNoteOf(state: GameState, payment: PaymentState): string | null {
  const findable = payment.searchFindable;
  if (!findable || findable.length === 0 || payment.action.kind !== "playCard") return null;
  const pickedCards = new Set(
    payment.query.sources
      .filter((source) => payment.picked.includes(source.optionId))
      .flatMap((source) => spentHandCardOf(source) ?? []),
  );
  if (findable.some((id) => pickedCards.has(id))) return null;
  const names = [...new Set(findable.map((id) => cardName(state, id)))];
  const subject = cardName(state, payment.action.instanceId);
  if (names.length === 1) return t("board.bar.searchOne", { name: names[0]!, subject });
  return t("board.bar.searchMany", { names: listAnd(names), subject });
}

/** True for a play of a card printed with an X cost (`specialCost: "X"`), whose X the player names in the pay step. */
export function printsXCost(state: GameState, action: ActionRef): boolean {
  if (action.kind !== "playCard") return false;
  const card = cardOf(state, action.instanceId);
  return !!card && "specialCost" in card && card.specialCost === "X";
}

/** The most X anyone could pay for, found the way the engine says: raise X until its pay step has no payment. */
function mostX(
  state: GameState,
  playerId: PlayerId,
  action: ActionRef,
  target: InstanceId | null,
  controllerId: PlayerId | null,
  costSelection: CostSelection | undefined,
  costChoices: CostChoices | undefined,
  abilityId: AbilityId | undefined,
  into: string | undefined,
  least: number,
  deps: EngineDeps,
): number {
  let best = least;
  for (let x = least + 1; x <= least + X_PROBE_LIMIT; x += 1) {
    const query = paymentFor(
      state,
      playerId,
      action,
      paymentContext(target, controllerId, costSelection, costChoices, abilityId, into, x),
      deps,
    );
    if (!query || (poolTotal(query.requirement) > 0 && query.suggested.length === 0)) break;
    best = x;
  }
  return best;
}

/**
 * The least X at which the cost's pick sized by X (`InPlayCostPick.count`; Radiate's "X enemies") takes as many cards
 * as the player picked, as the engine sizes it (`sizedAtX`). The engine refuses every other X for those picks, so the
 * pay step's X range starts here and `mostX` stops where the count no longer fits. Undefined for a play with no such
 * pick, or no pick made for it.
 */
function xOfCountedPicks(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  action: ActionRef,
  abilityId: AbilityId | undefined,
  costChoices: CostChoices | undefined,
  least: number,
): number | undefined {
  if (action.kind !== "playCard") return undefined;
  const cost = actionAbilityCost(state, deps, playerId, action, abilityId);
  const pick = cost?.chooseTargets;
  const picked = pick?.count ? costChoices?.[pick.slot]?.length : undefined;
  if (picked === undefined) return undefined;
  for (let x = least; x <= least + X_PROBE_LIMIT; x += 1) {
    const sized = sizedAtX(state, deps, action.instanceId, playerId, cost, x)?.chooseTargets;
    if (sized && sized.count === undefined && sized.min === picked) return x;
  }
  return undefined;
}

/** More than any hand and table can pay for; the probe stops at the first X the engine cannot be paid for anyway. */
const X_PROBE_LIMIT = 30;

/**
 * Names a different X. The payment is priced again at that X (the engine's `paymentFor`), and the sources the player
 * already picked stay picked wherever the engine still offers them. Clamped to the range; a no-op off an X cost.
 */
export function setPaymentX(
  state: GameState,
  playerId: PlayerId,
  payment: PaymentState,
  x: number,
  deps: EngineDeps,
): PaymentState {
  if (!payment.xRange) return payment;
  const next = Math.max(payment.xRange.min, Math.min(payment.xRange.max, Math.trunc(x)));
  if (next === payment.x) return payment;
  const query = paymentFor(
    state,
    playerId,
    payment.action,
    paymentContext(
      payment.target,
      payment.controllerId,
      payment.costSelection,
      payment.costChoices,
      payment.abilityId,
      payment.into,
      next,
    ),
    deps,
  );
  if (!query) return payment;
  // A picked set the query does not list (`offerPick`) is priced again for this X; any other pick goes once it is
  // no longer offered.
  let priced: PaymentState = { ...payment, x: next, query };
  for (const source of payment.query.sources) {
    if (payment.picked.includes(source.optionId)) {
      priced = withSet(state, playerId, priced, source, picksOf(source), deps);
    }
  }
  const offered = new Set(priced.query.sources.map((source) => source.optionId));
  return { ...priced, picked: payment.picked.filter((id) => offered.has(id)) };
}

/**
 * Toggles one source in or out of the payment. A hand card can be spent only once, so picking one way of spending it
 * (Organizational Support as a plain resource, or through its "When you spend this card" ability with one set of
 * exhausted cards or another; Energy Siphon at one amount of damage or another) drops any other way already picked for
 * that card (issue #279: the engine refused both, and the bar never said why). A card in play pays one cost too: a tap
 * that takes a card another picked source takes moves it over (`withoutCards`).
 */
export function togglePayment(payment: PaymentState, optionId: string): PaymentState {
  const group = parsePickGroupTile(optionId);
  if (group) {
    const next = pickGroupNext(payment, group.base, group.candidate);
    if (!next) return payment;
    const others = withoutCards(payment, cardsTapTakes(payment, optionId)).filter(
      (id) => !pickGroupWays(payment.query.sources, group.base).some((w) => w.optionId === id),
    );
    return { ...payment, picked: next.optionId === null ? others : [...others, next.optionId] };
  }
  const exhaust = parseExhaustPick(optionId);
  if (exhaust) {
    const next = exhaustPickOptionId(payment, exhaust.card, exhaust.candidate);
    if (next === null) return payment;
    const others = withoutCards(payment, cardsTapTakes(payment, optionId)).filter(
      (id) => handCardSpentBy(payment, id) !== exhaust.card,
    );
    return { ...payment, picked: [...others, next] };
  }
  if (payment.picked.includes(optionId)) {
    return { ...payment, picked: payment.picked.filter((id) => id !== optionId) };
  }
  const card = handCardSpentBy(payment, optionId);
  const freed = withoutCards(payment, cardsTapTakes(payment, optionId));
  const kept = card ? freed.filter((id) => handCardSpentBy(payment, id) !== card) : freed;
  return { ...payment, picked: [...kept, optionId] };
}

/** The cards in play a tap on `optionId` adds to what the payment takes; none for a tap that takes a pick back out. */
function cardsTapTakes(payment: PaymentState, optionId: string): readonly InstanceId[] {
  const group = parsePickGroupTile(optionId);
  if (group) return groupPicked(payment, group.base).includes(group.candidate) ? [] : [group.candidate];
  const exhaust = parseExhaustPick(optionId);
  if (exhaust) return exhaustedBy(payment, exhaust.card).includes(exhaust.candidate) ? [] : [exhaust.candidate];
  if (payment.picked.includes(optionId)) return [];
  return payment.query.sources.find((source) => source.optionId === optionId)?.takes ?? [];
}

/** The picked sources that take one of `cards` already. */
const pickedTaking = (payment: PaymentState, cards: readonly InstanceId[]): readonly PaymentSource[] =>
  payment.query.sources.filter(
    (source) => payment.picked.includes(source.optionId) && source.takes?.some((id) => cards.includes(id)),
  );

/**
 * The payment's picks once `cards` are freed for another source: a picked set goes on without them (a hand card left
 * with none is spent plainly), and any other source that takes one is dropped.
 */
function withoutCards(payment: PaymentState, cards: readonly InstanceId[]): readonly string[] {
  const { sources } = payment.query;
  const taking = new Map(pickedTaking(payment, cards).map((source) => [source.optionId, source]));
  return payment.picked.flatMap((id) => {
    const source = taking.get(id);
    if (!source) return [id];
    const left = picksOf(source).filter((card) => !cards.includes(card));
    if (left.length === 0 && source.spendsHandCard) {
      return sources.find((s) => s.kind === "handCard" && s.instanceId === source.instanceId)?.optionId ?? [];
    }
    // A single pick, or an ability that exhausts its own card, has no smaller set.
    if (!source.pick || left.length === 0 || left.length === picksOf(source).length) return [];
    const [base, key] = [optionBase(id), pickKey(left)];
    return sources.find((s) => optionBase(s.optionId) === base && pickKey(picksOf(s)) === key)?.optionId ?? [];
  });
}

/**
 * A hand card spent through its own "When you spend this card, exhaust up to N … → generate …" ability is one engine
 * option per set of cards exhausted (Organizational Support with four S.H.I.E.L.D. cards ready: 14 options, issue
 * #326). These are the options of `card` whose only choice is that set: none with an amount (`costSelection`; Energy
 * Siphon's damage stays one tile per amount).
 */
function exhaustPickOptions(sources: readonly PaymentSource[], card: InstanceId): readonly PaymentSource[] {
  return sources.filter((source) => source.instanceId === card && isExhaustPick(source));
}

const isExhaustPick = (source: PaymentSource): boolean =>
  source.spendsHandCard === true && source.pick !== undefined && source.costSelection === undefined;

/** The cards a source's own cost picks. */
const picksOf = (source: PaymentSource | undefined): readonly InstanceId[] =>
  Object.values(source?.costChoices ?? {}).flat();

/**
 * The one card a resource ability's own cost picks, which is what tells its options apart: every option of Sync Ratio
 * names the same SP//dr Suit (issue #601), and each of Jet Belt's the same Jet Belt. So it is the card the option's tile
 * shows, its stop on the focus route and the card a tap on it means. Null for a source with no such pick.
 */
export function pickedCardOf(source: PaymentSource): InstanceId | null {
  if (source.kind !== "resourceAbility" || source.spendsHandCard) return null;
  const picks = picksOf(source);
  return picks.length === 1 ? picks[0]! : null;
}

/** The option id without the cards its own cost picks ("@<slot>=<id>,..."): what is common to one ability's options. */
const optionBase = (optionId: string): string => optionId.split("@")[0]!;

/**
 * The bases (`optionBase`) of resource abilities whose cost picks any number of cards to exhaust, one engine option per
 * subset (Enhanced Combat Sense: exhaust any Weapon/Tech upgrades). The engine says which those are
 * (`PaymentSource.pick`), so a single pick (Sync Ratio) or a fixed set is never one. A hand card's own spending
 * (`spendsHandCard`) is not one.
 */
function pickGroupBases(sources: readonly PaymentSource[]): readonly string[] {
  return [
    ...new Set(
      sources
        .filter((source) => source.pick !== undefined && !source.spendsHandCard && source.costSelection === undefined)
        .map((source) => optionBase(source.optionId)),
    ),
  ];
}

/** Every option of one multi-pick ability, whatever it picks (the empty set included). */
function pickGroupWays(sources: readonly PaymentSource[], base: string): readonly PaymentSource[] {
  return sources.filter(
    (source) => source.kind === "resourceAbility" && !source.spendsHandCard && optionBase(source.optionId) === base,
  );
}

const PICK_GROUP = "pick:";
const pickGroupTileId = (base: string, candidate: InstanceId): string => `${PICK_GROUP}${candidate}@${base}`;
function parsePickGroupTile(optionId: string): { readonly base: string; readonly candidate: InstanceId } | null {
  if (!optionId.startsWith(PICK_GROUP)) return null;
  const at = optionId.indexOf("@");
  if (at < 0) return null;
  return { candidate: optionId.slice(PICK_GROUP.length, at) as InstanceId, base: optionId.slice(at + 1) };
}

/** The picked cards with `candidate` added or taken out; null when the cost picks no more cards than it has. */
function withCandidate(
  most: number,
  picked: readonly InstanceId[],
  candidate: InstanceId,
): readonly InstanceId[] | null {
  if (picked.includes(candidate)) return picked.filter((id) => id !== candidate);
  return picked.length < most ? [...picked, candidate] : null;
}

/** The cards one multi-pick ability's picked option exhausts now. */
const groupPicked = (payment: PaymentState, base: string): readonly InstanceId[] =>
  picksOf(pickGroupWays(payment.query.sources, base).find((way) => payment.picked.includes(way.optionId)));

/**
 * What a tap on one multi-pick tile does: the set of cards the ability's picked option exhausts now, with `candidate`
 * added or taken out. Null when the cost can't exhaust that set, or it still has to be offered (`offerPick`);
 * `optionId` is null for the empty set, which is no pick.
 */
function pickGroupNext(
  payment: PaymentState,
  base: string,
  candidate: InstanceId,
): { readonly optionId: string | null } | null {
  const ways = pickGroupWays(payment.query.sources, base);
  const next = withCandidate(ways[0]?.pick?.max ?? 0, groupPicked(payment, base), candidate);
  if (!next) return null;
  if (next.length === 0) return { optionId: null };
  const key = pickKey(next);
  const way = ways.find((w) => pickKey(picksOf(w)) === key);
  return way ? { optionId: way.optionId } : null;
}

/** The payment with the source that exhausts `cards` the way `source` does among its sources; as it was if listed. */
function withSet(
  state: GameState,
  playerId: PlayerId,
  payment: PaymentState,
  source: PaymentSource,
  cards: readonly InstanceId[],
  deps: EngineDeps,
): PaymentState {
  const { query } = payment;
  if (!source.pick || cards.length === 0) return payment;
  const key = pickKey(cards);
  const base = optionBase(source.optionId);
  if (query.sources.some((s) => optionBase(s.optionId) === base && pickKey(picksOf(s)) === key)) return payment;
  const context = paymentContext(
    payment.target,
    payment.controllerId,
    payment.costSelection,
    payment.costChoices,
    payment.abilityId,
    payment.into,
    payment.x,
  );
  const added = paymentSourceWith(state, playerId, payment.action, context, source, cards, deps);
  return added ? { ...payment, query: { ...query, sources: [...query.sources, added] } } : payment;
}

/**
 * The payment ready for a tap on one exhaust tile. With many cards ready the engine lists only some of the sets a cost
 * can exhaust, though any is legal, so each set this tap makes is priced and added first when it is missing: the one it
 * adds to, and one that gives up a card to it (`withoutCards`).
 */
export function offerPick(
  state: GameState,
  playerId: PlayerId,
  payment: PaymentState,
  optionId: string,
  deps: EngineDeps,
): PaymentState {
  const cards = cardsTapTakes(payment, optionId);
  for (const source of pickedTaking(payment, cards)) {
    const left = picksOf(source).filter((card) => !cards.includes(card));
    payment = withSet(state, playerId, payment, source, left, deps);
  }
  const { sources } = payment.query;
  const group = parsePickGroupTile(optionId);
  const exhaust = parseExhaustPick(optionId);
  const way = group
    ? pickGroupWays(sources, group.base)[0]
    : exhaust
      ? exhaustPickOptions(sources, exhaust.card)[0]
      : undefined;
  if (!way?.pick) return payment;
  const next = group
    ? withCandidate(way.pick.max, groupPicked(payment, group.base), group.candidate)
    : withCandidate(way.pick.max, exhaustedBy(payment, exhaust!.card), exhaust!.candidate);
  return next ? withSet(state, playerId, payment, way, next, deps) : payment;
}

/** Why a tile is held once its cost picks as many cards as it can. */
const pickFull = (most: number): string => t("board.bar.exhaustsUpTo", { n: most });

/**
 * The strip's tiles for a resource ability whose cost picks any number of cards: one tile per card it could exhaust,
 * showing that card, in place of one per subset. A tap adds the card to the set or takes it out (`togglePayment`).
 */
export function pickGroupTiles(state: GameState, payment: PaymentState): readonly PaymentSourceView[] {
  const { sources } = payment.query;
  return pickGroupBases(sources).flatMap((base) => {
    const ways = pickGroupWays(sources, base);
    const { candidates, max } = ways[0]!.pick!;
    const exhausted = groupPicked(payment, base);
    return candidates.map((candidate): PaymentSourceView => {
      const alone = ways.find((way) => pickKey(picksOf(way)) === candidate);
      const spent = exhausted.includes(candidate);
      const reachable = spent || exhausted.length < max;
      return {
        optionId: pickGroupTileId(base, candidate),
        kind: "resourceAbility",
        instanceId: candidate,
        label: cardName(state, candidate),
        pool: alone?.pool ?? { physical: 0, mental: 0, energy: 0, wild: 0 },
        spent,
        helperName: null,
        amountNote: t("board.tag.exhaust"),
        discardOrder: null,
        onTop: false,
        underSubject: null,
        orderNote: null,
        lockedReason: reachable ? null : pickFull(max),
        exhaustFor: ways[0]!.instanceId,
        counterNote: null,
      };
    });
  });
}

/**
 * Every card a source stands for on the board, for the focus route and which cards read as spendable: the one card a
 * single pick names, each card a multi-pick ability could exhaust (`PaymentSource.pick`), a hand card with each card it
 * could exhaust, else the source's own card.
 */
export function sourceCardsOf(source: PaymentSource): readonly InstanceId[] {
  if (source.pick && source.costSelection === undefined) {
    return source.spendsHandCard ? [source.instanceId, ...source.pick.candidates] : source.pick.candidates;
  }
  return [pickedCardOf(source) ?? source.instanceId];
}

/** A set of picked cards as one key: two options exhausting the same cards have the same key. */
const pickKey = (ids: Iterable<InstanceId>): string => [...ids].sort().join(",");

const EXHAUST_PICK = "exhaust:";
const exhaustPickId = (card: InstanceId, candidate: InstanceId): string => `${EXHAUST_PICK}${card}:${candidate}`;
function parseExhaustPick(optionId: string): { readonly card: InstanceId; readonly candidate: InstanceId } | null {
  if (!optionId.startsWith(EXHAUST_PICK)) return null;
  const [card, candidate] = optionId.slice(EXHAUST_PICK.length).split(":");
  return card && candidate ? { card: card as InstanceId, candidate: candidate as InstanceId } : null;
}

/**
 * The engine option a tap on one exhaust tile (`PaymentSourceView.exhaustFor`) picks: the set of cards the hand card's
 * picked way exhausts now, with `candidate` added or taken out. Taking out the last one spends the card plainly, so it
 * stays picked. Null when the card can exhaust no more ("up to 3"), or that set still has to be offered (`offerPick`).
 */
export function exhaustPickOptionId(payment: PaymentState, card: InstanceId, candidate: InstanceId): string | null {
  const { sources } = payment.query;
  const set = withCandidate(mostExhausted(sources, card), exhaustedBy(payment, card), candidate);
  if (!set) return null;
  if (set.length === 0) {
    return sources.find((source) => source.kind === "handCard" && source.instanceId === card)?.optionId ?? null;
  }
  const key = pickKey(set);
  return exhaustPickOptions(sources, card).find((way) => pickKey(picksOf(way)) === key)?.optionId ?? null;
}

/** The hand cards whose way of spending picks cards to exhaust, in hand order (two Organizational Supports are two). */
const exhaustersOf = (sources: readonly PaymentSource[]): readonly InstanceId[] => [
  ...new Set(sources.filter(isExhaustPick).map((source) => source.instanceId)),
];

/** The cards a hand card's picked way of spending exhausts now. */
const exhaustedBy = (payment: PaymentState, card: InstanceId): readonly InstanceId[] =>
  picksOf(exhaustPickOptions(payment.query.sources, card).find((way) => payment.picked.includes(way.optionId)));

/** The most cards one use of a hand card's way of spending exhausts ("up to 3"). */
const mostExhausted = (sources: readonly PaymentSource[], card: InstanceId): number =>
  exhaustPickOptions(sources, card)[0]?.pick?.max ?? 0;

/** The cards one hand card could exhaust. */
const exhaustable = (sources: readonly PaymentSource[], card: InstanceId): readonly InstanceId[] =>
  exhaustPickOptions(sources, card)[0]?.pick?.candidates ?? [];

/**
 * The hand card that exhausts `candidate`, or would on a tap: the copy already exhausting it, else the first with room
 * for one card more, one already being spent before one still in hand. So a second Organizational Support takes over
 * once the first can exhaust no more, as on the decision sheet (`assignedTiles` in `spend-choice.ts`). With no room
 * left it is the first copy that could exhaust the card. Null when no hand card can.
 */
function exhausterOf(payment: PaymentState, candidate: InstanceId): InstanceId | null {
  const { sources } = payment.query;
  const able = exhaustersOf(sources).filter((card) => exhaustable(sources, card).includes(candidate));
  const spending = (card: InstanceId): boolean => payment.picked.some((id) => handCardSpentBy(payment, id) === card);
  const inTurn = [...able.filter(spending), ...able.filter((card) => !spending(card))];
  return (
    able.find((card) => exhaustedBy(payment, card).includes(candidate)) ??
    inTurn.find((card) => exhaustedBy(payment, card).length < mostExhausted(sources, card)) ??
    inTurn[0] ??
    null
  );
}

/**
 * The strip's tiles for the hand cards whose way of spending picks cards to exhaust: one tile per card they could
 * exhaust, in place of one per set (`PaymentSourceView.exhaustFor`). Two copies share one row of tiles, since a card
 * exhausts for one of them only (`exhausterOf`).
 */
export function exhaustPickTiles(state: GameState, payment: PaymentState): readonly PaymentSourceView[] {
  const { sources } = payment.query;
  const candidates = [...new Set(exhaustersOf(sources).flatMap((card) => exhaustable(sources, card)))];
  return candidates.map((candidate): PaymentSourceView => {
    const card = exhausterOf(payment, candidate)!;
    const exhausted = exhaustedBy(payment, card);
    const spent = exhausted.includes(candidate);
    const most = mostExhausted(sources, card);
    const alone = exhaustPickOptions(sources, card).find((way) => pickKey(picksOf(way)) === candidate);
    const plain = sources.find((source) => source.kind === "handCard" && source.instanceId === card);
    return {
      optionId: exhaustPickId(card, candidate),
      kind: "resourceAbility",
      instanceId: candidate,
      label: cardName(state, candidate),
      pool: alone ? poolLess(alone.pool, plain?.pool) : { physical: 0, mental: 0, energy: 0, wild: 0 },
      spent,
      helperName: null,
      amountNote: t("board.tag.exhaust"),
      discardOrder: null,
      onTop: false,
      underSubject: null,
      orderNote: null,
      lockedReason: spent || exhausted.length < most ? null : pickFull(most),
      exhaustFor: card,
      counterNote: null,
    };
  });
}

/** A payer's name for the ring: an exhaust tile's option changes with which copy would exhaust the card. */
export const payerKey = ({ optionId, exhaustFor, instanceId }: PaymentSourceView): string =>
  exhaustFor ? `exhaust:${instanceId}` : optionId;

/** What one pool adds over another, by type: an exhaust tile's share of its hand card's way of spending. */
function poolLess(
  pool: Readonly<Record<ResourceIconType, number>>,
  less: Readonly<Record<ResourceIconType, number>> | undefined,
): Record<ResourceIconType, number> {
  const out = { ...pool };
  for (const type of Object.keys(out) as ResourceIconType[]) out[type] = Math.max(0, out[type] - (less?.[type] ?? 0));
  return out;
}

/** The hand card a source discards when it is picked, or null for a resource ability on a card that stays put. */
function handCardSpentBy(payment: PaymentState, optionId: string): InstanceId | null {
  const source = payment.query.sources.find((candidate) => candidate.optionId === optionId);
  if (!source) return null;
  return source.kind === "handCard" || source.spendsHandCard ? source.instanceId : null;
}

/**
 * The option a tap on the card itself toggles (the hand fan, Inspect's "Pay with"): the way it is already spent when
 * one is picked, so the tap takes it back out, else the first way the engine offers.
 */
export function cardTapOption(payment: PaymentState, instanceId: InstanceId): string | null {
  const options = payment.query.sources.filter((source) => (pickedCardOf(source) ?? source.instanceId) === instanceId);
  const paying = options.find((source) => payment.picked.includes(source.optionId));
  // A card a multi-pick ability could exhaust: the tap toggles it in the set, as its tile does.
  const base = pickGroupBases(payment.query.sources).find((candidate) =>
    pickGroupWays(payment.query.sources, candidate)[0]?.pick?.candidates.includes(instanceId),
  );
  if (base && !paying) {
    const ways = pickGroupWays(payment.query.sources, base);
    const picked = picksOf(ways.find((way) => payment.picked.includes(way.optionId)));
    // A full set takes no other card: the tap is for any other way that card pays.
    const full = picked.length >= (ways[0]?.pick?.max ?? 0) && !picked.includes(instanceId);
    if (!full) return pickGroupTileId(base, instanceId);
  }
  // A set's own options are its tiles', not another way for the card to pay.
  const own = paying ?? options.find((source) => !base || optionBase(source.optionId) !== base);
  // A card in play a hand card could exhaust (Organizational Support): the tap is its tile's. One with a resource
  // ability of its own (Support Staff) keeps that, unless a hand card exhausts it already.
  const card = exhausterOf(payment, instanceId);
  if (card && exhaustedBy(payment, card).includes(instanceId)) return exhaustPickId(card, instanceId);
  if (own) return own.optionId;
  // No copy can take one card more: the tap would change nothing.
  return card && exhaustedBy(payment, card).length < mostExhausted(payment.query.sources, card)
    ? exhaustPickId(card, instanceId)
    : null;
}

/** The card a payment tile shows. */
export const tileCardOf = (source: PaymentSourceView): InstanceId => source.pickedCard ?? source.instanceId;

/** The cards that pay from the player's own hand row; a teammate's, or one under its host, has a tile instead. */
export const handRowSources = (view: Pick<PaymentView, "sources">): readonly InstanceId[] =>
  view.sources
    .filter((source) => source.kind === "handCard" && source.helperName === null && source.tuckedUnder === undefined)
    .map((source) => source.instanceId);

/**
 * The cards with more than one way to pay on show: several tiles (Support Staff's own resource, and exhausting it for
 * Organizational Support), or a tile beside the card in hand. A card is one focus stop, which could only press one of
 * them, so each of these tiles is a stop of its own (`drawPaymentTable`).
 */
export function severalWaysCards(view: PaymentView): ReadonlySet<InstanceId> {
  const shown = [...view.tableSources.map(tileCardOf), ...handRowSources(view)];
  return new Set(shown.filter((id, index) => shown.indexOf(id) !== index));
}

/**
 * How a card on the table reads while a cost is paid: "selected" once a picked way spends it or exhausts it, "rest"
 * while a tap on it would pick one, else "unavailable".
 */
export function paymentCardState(payment: PaymentState, id: InstanceId): "selected" | "rest" | "unavailable" {
  const { sources } = payment.query;
  const spent = sources.some(
    (source) => payment.picked.includes(source.optionId) && (source.instanceId === id || picksOf(source).includes(id)),
  );
  if (spent) return "selected";
  if (sources.some((source) => source.instanceId === id)) return "rest";
  return cardTapOption(payment, id) === null ? "unavailable" : "rest";
}

/**
 * Toggles one `playCostReduction` ability in or out of the play (docs/phase7-wave3.md §3.20). A no-op for anything
 * but a `playCard` action — nothing else carries `costReductionAbilities`.
 */
export function toggleCostReduction(payment: PaymentState, option: CostReductionOption): PaymentState {
  if (payment.action.kind !== "playCard") return payment;
  const matches = (r: { readonly instanceId: InstanceId; readonly abilityId: AbilityId }) =>
    r.instanceId === option.instanceId && r.abilityId === option.abilityId;
  const reductions = payment.reductions.some(matches)
    ? payment.reductions.filter((r) => !matches(r))
    : [...payment.reductions, { instanceId: option.instanceId, abilityId: option.abilityId }];
  return { ...payment, reductions };
}

/** Clears the selection, so a player can start the payment over without cancelling. */
export const clearPayment = (payment: PaymentState): PaymentState => ({ ...payment, picked: [], reductions: [] });

/** The pay step's line about overpaying, for a card the engine says reads it. */
function overpayHintOf(
  state: GameState,
  query: PaymentQuery,
  met: readonly OverpaidAmount[] | null,
): OverpayHint | null {
  const card = query.overpayCard === undefined ? undefined : cardOf(state, query.overpayCard);
  return card && query.overpayReads ? overpayHint(card, query.overpayReads, met, artLanguageNow()) : null;
}

/**
 * The pay step as the bar and the hand draw it. `verdict` is the engine's judgement of these exact picks
 * (`payment-verdict.ts`): null while it is still being judged off the main thread, and judged here, in-thread, when
 * left out (tests and the in-thread hosts). While it is judged, the bar keeps showing `shown`, the verdict on the picks
 * before (Pay's readiness, its reason, a held overpay-only source), so it doesn't flicker on every tap; only `command`
 * waits for the new verdict.
 */
export function paymentView(
  state: GameState,
  playerId: PlayerId,
  payment: PaymentState,
  headline: string,
  deps: EngineDeps,
  verdict: PaymentVerdict | null = judgePayment(state, playerId, payment, deps),
  shown: PaymentVerdict | null = null,
): PaymentView {
  const { query, picked } = payment;
  const pricedSources = withSpentDoubling(state, playerId, payment, deps);
  const byOption = new Map(pricedSources.map((source) => [source.optionId, source] as const));

  const spendable = new Map<string, PaymentSource>();
  const spent = new Map<string, PaymentSource>();
  for (const source of pricedSources) {
    if (picked.includes(source.optionId)) spent.set(source.optionId, source);
    else spendable.set(source.optionId, source);
  }

  const countsToCost = (optionId: string) => byOption.get(optionId)?.overpayOnly !== true;
  const paid = picked.reduce(
    (total, optionId) => total + (countsToCost(optionId) ? poolTotal(byOption.get(optionId)?.pool) : 0),
    0,
  );
  const payingPool = picked.reduce<ResourcePool>(
    (pool, optionId) => (countsToCost(optionId) ? addPools(pool, byOption.get(optionId)?.pool ?? EMPTY_POOL) : pool),
    EMPTY_POOL,
  );
  const overpayOnlyPaid = picked.reduce(
    (total, optionId) => total + (countsToCost(optionId) ? 0 : poolTotal(byOption.get(optionId)?.pool)),
    0,
  );

  const { action } = payment;
  const subject = action.kind === "playCard" || action.kind === "useAbility" ? action.instanceId : null;
  const costReductionOptions =
    action.kind === "playCard" ? costReductionOptionsFor(state, playerId, action.instanceId, deps) : [];
  const reductionAmount = costReductionTotal(payment.reductions, deps);

  // Still being judged (`verdict` null): nothing to send yet, and the bar reads as it did for the picks before.
  const drawn = verdict ?? shown;
  const covered = drawn?.covered ?? false;
  const accepted = drawn?.command != null;

  const fixed =
    reductionAmount > 0
      ? { ...query.requirement, generic: Math.max(0, query.requirement.generic - reductionAmount) }
      : query.requirement;
  // The least that pays: the fixed cost and the smallest spend the player may choose ("spend X" needs 1 of its type).
  const spendX = spendXOf(state, deps, playerId, payment);
  const chosenRange = chosenSpendRange(query, spendX);
  const requirement = withSpentX(fixed, spendX?.resource ?? "any", chosenRange?.min ?? 0);
  const landing = subjectDiscardLanding(state, action);
  const order = discardOrderOf(state, playerId, picked, byOption, landing?.pile ?? null);
  const sources: PaymentSourceView[] = pricedSources.map((source) => {
    const place = order.get(source.optionId);
    const underSubject = place?.underSubject && landing ? cardName(state, landing.id) : null;
    const onTop = place?.onTop ?? false;
    const pickedCard = pickedCardOf(source);
    return {
      ...source,
      ...(pickedCard ? { pickedCard, pickedTucked: locateCard(state, pickedCard)?.kind === "tucked" } : {}),
      spent: picked.includes(source.optionId),
      helperName: helperNameOf(state, playerId, source),
      amountNote: amountNoteOf(source),
      counterNote: counterNoteOf(state, playerId, source, deps),
      discardOrder: place?.position ?? null,
      onTop,
      underSubject,
      orderNote: onTop ? onTopNote() : underSubject !== null ? underNoteFor(underSubject) : null,
      lockedReason:
        source.overpayOnly && !picked.includes(source.optionId) && !covered
          ? "Only to overpay: pick what pays for the card first"
          : null,
    };
  });
  // A chosen-size cost (`chosenResources`) spends up to `max` and overpays the rest, a "spend X" cost spends its X as
  // well (RRG 1.8 "Cost", p. 13: only what is beyond the cost is overpaid); any other cost spends what it requires.
  // Only counted once the engine accepts the selection.
  const exhaustTiles = [...exhaustPickTiles(state, payment), ...pickGroupTiles(state, payment)];
  const pickGroups = pickGroupBases(query.sources);
  const requiredTotal = poolTotal(fixed) + (query.chosenResources?.max ?? spentAsX(spendX, payingPool, fixed));
  const overpaid = accepted ? Math.max(0, paid - requiredTotal) + overpayOnlyPaid : 0;
  const hint = overpayHintOf(state, query, drawn?.overpayMet ?? null);
  return {
    headline,
    subject,
    paid,
    required: poolTotal(requirement),
    choosesSpend: chosenRange !== null,
    requirement,
    requiredLabel: requiredLabelOf(poolTotal(fixed), chosenRange),
    priceNote:
      payment.destinationNote ??
      (subject !== null && action.kind === "playCard" ? priceNoteFor(state, playerId, subject, deps) : null),
    searchNote: searchNoteOf(state, payment),
    outstanding: outstandingTypes({ ...query, requirement }, picked, byOption),
    spendable,
    spent,
    sources,
    tableSources: [
      ...sources.filter(
        (source) =>
          // A card spent from under its host (`spendableFromTucked`: Falcon's Resource Reserve) is in no hand, so the
          // hand row never draws it; the strip does (issue #922).
          (source.kind === "resourceAbility" || source.helperName !== null || source.tuckedUnder !== undefined) &&
          !exhaustPickOptions(query.sources, source.instanceId).some((way) => way.optionId === source.optionId) &&
          !pickGroups.includes(optionBase(source.optionId)),
      ),
      ...exhaustTiles,
      ...notForSources(state, query),
    ],
    subjectInHand: subject !== null && locateCard(state, subject)?.kind === "hand",
    overpaid,
    lockedNote:
      ((held) => (held ? `${held.label}: ${held.lockedReason}` : null))(
        sources.find((source) => source.lockedReason !== null) ?? notForSources(state, query)[0],
      ) ?? exhaustLockedNote(state, exhaustTiles),
    payLabel:
      picked.length === 0 && poolTotal(requirement) === 0 && query.overpayMatters
        ? t("board.bar.withoutOverpaying")
        : null,
    // Left out where the met line counts the same number; one that counts only what the card reads says less. Held back
    // while the picks are judged: the line still counts the picks before, so the two would disagree for a moment.
    overpaidNote:
      overpaid > 0 &&
      !(hint && verdict === null) &&
      overpaid !== hint?.amounts?.reduce((sum, { count }) => sum + count, 0)
        ? t("board.bar.overpaidBy", { n: overpaid })
        : null,
    overpayHint: hint,
    orderNote: sources.find((source) => source.orderNote !== null)?.orderNote ?? null,
    // A helper's cards, then the parts of the cost a helper pays in the user's place (`costSelection.paidBy`).
    helperLines: [...helperLinesOf(sources), ...costHelpLines(state, playerId, payment.costSelection)],
    counterNotes: counterNotesOf(
      state,
      playerId,
      sources.filter((source) => source.spent),
      deps,
    ),
    command: verdict?.command ?? null,
    blockedBy: drawn?.blockedBy ?? null,
    judging: verdict === null,
    payReady: accepted,
    costReductionOptions,
    xPicker:
      payment.xRange && payment.x !== undefined
        ? {
            value: payment.x,
            min: payment.xRange.min,
            max: payment.xRange.max,
            label: `X: ${payment.x} (${payment.xRange.min} to ${payment.xRange.max})`,
          }
        : null,
    reductions: payment.reductions,
  };
}

/**
 * Alliance payment approval (RRG 1.8 "Alliance", p. 6; docs/phase7-wave4.md §4 Q10, "USER DECISION 2026-09-25":
 * each contributing player approves their own contribution before the command is sent).
 *
 * The engine already accepts one command naming every spent card, from any player's hand (`paymentFor`'s own
 * `sources` include another player's hand cards for an alliance card, and on any payment a card that "can be spent for"
 * the payer: The Defenders, `iron_fist` 64033, or Everyday Hero, `nova` 28019; `packages/engine/src/actions.ts`'s
 * `paymentOptions`) — this module never changes that. The same approval covers both kinds of helper. What's missing on the client side is consent: a payer could
 * otherwise spend a teammate's hand card with nothing more than a tap. This is the pure read of "whose cards, and
 * which ones, does the current selection spend" that the approval flow (`scenes/board/controller.ts`'s
 * `#selection.kind === "confirmingAllianceHelp"`) walks through one player at a time before dispatching.
 *
 * Hot-seat only (docs/phase7-wave4.md §4 Q10's own doc comment): this build has no multiplayer-netcode layer yet
 * (`engine/host.ts`'s own doc comment — a `WorkerEngineHost` off the main thread, not a network host), every seat
 * plays on the one local session, and the board's perspective already follows whoever must act
 * (`engine/acting-player.ts`). So "asking the other seats" is a same-device, pass-the-controller prompt addressed
 * to each helper in turn, not a request across a network boundary.
 */
export interface AllianceHelper {
  readonly playerId: PlayerId;
  /** The picked sources this player owns, in payment order. */
  readonly instanceIds: readonly InstanceId[];
}

type SpendX = NonNullable<AbilityCost["resourcesX"]>;

/** The "spend X" part of the cost being paid: an ability's, or the played event's beside its printed cost. */
const spendXOf = (
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  { action, abilityId }: PaymentState,
): SpendX | undefined => actionAbilityCost(state, deps, playerId, action, abilityId)?.resourcesX;

/** How many of the picked resources X takes, as the engine reads the payment (`resourceVars`). */
const spentAsX = (x: SpendX | undefined, pool: ResourcePool, requirement: ResolvedRequirement): number =>
  x ? Math.min(mostSpendableX(pool, requirement, x.resource), x.max ?? Infinity) : 0;

/** How many more resources the picks owe: by count, or by type when enough were picked but of the wrong one. */
export const paymentShortBy = (view: Pick<PaymentView, "paid" | "required" | "outstanding">): number =>
  Math.max(
    view.required - view.paid,
    view.outstanding.reduce((total, { count }) => total + count, 0),
    0,
  );

/** How many resources the player chooses to spend on top of the fixed cost ("spend up to 2", "spend X"), or null. */
function chosenSpendRange(
  query: PaymentQuery,
  x: SpendX | undefined,
): { readonly min: number; readonly max: number | null } | null {
  if (query.chosenResources) return query.chosenResources;
  return x ? { min: x.min ?? 0, max: x.max ?? null } : null;
}

/** The bar's denominator: the fixed cost, or the fixed cost plus a chosen spend's range ("1–2", "1+"). */
export function requiredLabelOf(
  fixed: number,
  range: { readonly min: number; readonly max: number | null } | null,
): string {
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
export function allianceHelpersOf(
  state: GameState,
  payerId: PlayerId,
  payment: PaymentState,
): readonly AllianceHelper[] {
  const byOption = new Map(payment.query.sources.map((source) => [source.optionId, source] as const));
  const byPlayer = new Map<PlayerId, InstanceId[]>();
  for (const optionId of payment.picked) {
    const source = byOption.get(optionId);
    if (!source) continue;
    const owner = controllerOf(state, source.instanceId);
    if (!owner || owner === payerId) continue;
    const list = byPlayer.get(owner) ?? [];
    list.push(source.instanceId);
    byPlayer.set(owner, list);
  }
  return state.players
    .map((player) => player.playerId)
    .filter((playerId) => byPlayer.has(playerId))
    .map((playerId) => ({ playerId, instanceIds: byPlayer.get(playerId)! }));
}

/**
 * A tile or slot narrower than this carries the compact tags (`spentTagText`, `sourceTagText`): the number alone, a
 * marker for the card that ends first or second, one short word. A phone's strip tile is 55 to 75 px wide, where the
 * spelled-out "spent 2 · on top" shrank to nothing or was not drawn at all.
 */
export const COMPACT_TAG_WIDTH = 96;
export const isCompactTag = (width: number): boolean => width < COMPACT_TAG_WIDTH;

/**
 * The tag on a picked source: "spent", numbered for a discarded card ("spent 2"), "on top" for the card its pile will
 * show last (the order is worth seeing), or "under <card>" when the card being paid for is discarded on top of the
 * payment (an event). Compact: the number alone, "2▲" for on top and "2▼" for under the card being paid for.
 */
export function spentTagText(
  source: Pick<PaymentSourceView, "discardOrder" | "onTop"> & { readonly underSubject?: string | null },
  compact = false,
): string {
  if (source.discardOrder === null) return t("board.tag.spent");
  const n = source.discardOrder;
  if (compact) return source.onTop ? `${n}▲` : source.underSubject ? `${n}▼` : `${n}`;
  if (source.onTop) return t("board.tag.spentOnTop", { n });
  if (source.underSubject) return t("board.tag.spentUnder", { n, card: source.underSubject });
  return t("board.tag.spentN", { n });
}

/**
 * What the strip tile says about where its card comes from or what it is, apart from being spent: another hand's
 * owner, the amount it takes, "overpay only", "from hand" or "in play". Compact: "extra" for an overpay-only source,
 * the word that fits a narrow tile; the bar's own lock note says the whole rule.
 */
export function sourceTagText(source: PaymentSourceView, compact = false): string {
  if (source.notFor) return t("board.tag.cantPay");
  if (source.helperName !== null) return source.helperName;
  if (source.amountNote !== null) return source.amountNote;
  if (source.overpayOnly) return t(compact ? "board.tag.extra" : "board.tag.overpayOnly");
  if (source.pickedTucked || source.tuckedUnder !== undefined) return t("board.tag.tucked");
  return t(source.spendsHandCard ? "board.tag.fromHand" : "board.tag.inPlay");
}

/** The hover note on the "on top" card: what it means, and why the order matters. */
export const onTopNote = (): string => t("board.bar.onTopNote");

/** The note on the last card picked when the card being paid for is discarded on top of it (an event, RRG 1.8 p. 18). */
export const underNoteFor = (subjectName: string): string => t("board.bar.underNote", { name: subjectName });

/**
 * Where the card being paid for goes after it resolves, when that is a discard pile: an event is discarded once its
 * effects resolve (RRG 1.8 "Event", p. 18), to its owner's pile (RRG 1.8 "Ownership and Control", p. 31), after the
 * payment cards went there. Read from the card's own type, the engine's rule (`resolve/play-card.ts`, `discardEvent`).
 * Null for a card that enters play, and for an ability's cost.
 */
function subjectDiscardLanding(
  state: GameState,
  action: ActionRef,
): { readonly id: InstanceId; readonly pile: PlayerId } | null {
  if (action.kind !== "playCard") return null;
  if (cardOf(state, action.instanceId)?.type !== "event") return null;
  const owner = state.instances[action.instanceId]?.ownerId;
  return owner ? { id: action.instanceId, pile: owner } : null;
}

interface DiscardPlace {
  readonly position: number;
  readonly pile: PlayerId;
  /** The last card picked for a pile nothing else lands on: left on top. */
  readonly onTop: boolean;
  /** The last card picked for the pile the paid-for event lands on: left second. */
  readonly underSubject: boolean;
}

/**
 * The sources with what each is worth for these picks. A waiting "treat the next card you spend as if it has double
 * the resources" (`PaymentSource.doubledPool`) doubles one card of the payment, the one the engine names for the picks
 * in their order (`doubledPaymentSource`); every other picked source is worth its plain `pool`. An unpicked source
 * shows what it would add if picked next: doubled while no picked card takes the doubling yet.
 */
function withSpentDoubling(
  state: GameState,
  playerId: PlayerId,
  payment: PaymentState,
  deps: EngineDeps,
): readonly PaymentSource[] {
  const { query, picked } = payment;
  if (!query.sources.some((source) => source.doubledPool)) return query.sources;
  const doubledId = doubledPaymentSource(state, playerId, picked, deps);
  return query.sources.map((source) => {
    if (!source.doubledPool) return source;
    const doubled = picked.includes(source.optionId)
      ? source.instanceId === doubledId
      : doubledId === null || doubledId === source.instanceId;
    return doubled ? { ...source, pool: source.doubledPool } : source;
  });
}

/**
 * Each picked hand card's place in its discard pile's share of the payment (`PaymentSourceView.discardOrder`), by
 * option id. `landingPile` is the pile the card being paid for is discarded to after resolving, if it is one: that
 * pile's last payment card ends under it, so it is not "on top" there. Another pile (an alliance helper's own) keeps
 * its own order.
 */
function discardOrderOf(
  state: GameState,
  payerId: PlayerId,
  picked: readonly string[],
  byOption: ReadonlyMap<string, PaymentSource>,
  landingPile: PlayerId | null,
): ReadonlyMap<string, DiscardPlace> {
  const byPile = new Map<PlayerId, string[]>();
  for (const optionId of picked) {
    const source = byOption.get(optionId);
    if (source?.kind !== "handCard") continue;
    // A discarded player card goes to its owner's pile (RRG 1.8 "Discard", p. 16).
    const pile = state.instances[source.instanceId]?.ownerId ?? payerId;
    byPile.set(pile, [...(byPile.get(pile) ?? []), optionId]);
  }
  const order = new Map<string, DiscardPlace>();
  for (const [pile, optionIds] of byPile) {
    optionIds.forEach((optionId, index) => {
      const last = index === optionIds.length - 1;
      const under = pile === landingPile;
      order.set(optionId, { position: index + 1, pile, onTop: last && !under, underSubject: last && under });
    });
  }
  return order;
}

/** "Organizational Support exhausts up to 3 cards", once the picked way exhausts as many as it can; else null. */
function exhaustLockedNote(state: GameState, tiles: readonly PaymentSourceView[]): string | null {
  const held = tiles.find((tile) => tile.lockedReason !== null);
  return held?.exhaustFor ? `${cardName(state, held.exhaustFor)} ${held.lockedReason}` : null;
}

/** Whose hand an alliance helper's card sits in, by hero name; null for anything the payer holds or in play. */
/** The strip tiles for `PaymentQuery.notForThisCard`: shown, never spendable (`PaymentSourceView.notFor`). */
function notForSources(state: GameState, query: PaymentQuery): readonly PaymentSourceView[] {
  return (query.notForThisCard ?? []).map((entry) => {
    const card = cardOf(state, entry.instanceId);
    return {
      optionId: `notFor:${entry.instanceId}:${entry.abilityId}`,
      kind: "resourceAbility",
      instanceId: entry.instanceId,
      label: entry.label,
      pool: { physical: 0, mental: 0, energy: 0, wild: 0 },
      spent: false,
      helperName: null,
      amountNote: null,
      discardOrder: null,
      onTop: false,
      underSubject: null,
      orderNote: null,
      lockedReason: notForReason(card && "text" in card ? card.text.current : ""),
      notFor: true,
      counterNote: null,
    };
  });
}

function helperNameOf(state: GameState, payerId: PlayerId, source: PaymentSource): string | null {
  if (source.kind !== "handCard") return null;
  const owner = state.players.find((player) => player.hand.includes(source.instanceId));
  if (!owner || owner.playerId === payerId) return null;
  return faceUpName(state, owner.identity.instanceId) ?? "Helper";
}

/** "take 2 damage" / "remove 2 threat" from the amount a source's own cost carries; null when it carries none. */
function amountNoteOf(source: PaymentSource): string | null {
  const selection = source.costSelection;
  if (!selection) return null;
  if (selection.damageSelf !== undefined) return t("board.tag.takeDamage", { n: selection.damageSelf });
  if (selection.removeThreat !== undefined) return t("board.tag.removeThreat", { n: selection.removeThreat });
  return null;
}

/** One use of a counter-removal resource ability: the card holding the counters and its count either side. */
interface CounterChange {
  readonly holder: InstanceId;
  readonly before: number;
  readonly after: number;
}

/**
 * The counters a resource ability's own cost removes (`AbilityCost.spendCounters`, a fixed amount), read before and
 * after this use. Generic: any ability that pays a counter, never a card. The holder is the ability's own card or the
 * payer's identity; a cost naming another card says nothing here. The engine names the first use of a repeatable
 * ability "ability:<id>:<abilityId>" and the n-th "…:<n>" for n from 2 (`resourceAbilityOptionId`), so `:n` starts after
 * n - 1 uses (Spider-Ham's toon counters). Another copy's use is its own source with its own holder.
 */
function counterChangeOf(
  state: GameState,
  playerId: PlayerId,
  source: PaymentSource,
  deps: EngineDeps,
): CounterChange | null {
  if (source.kind !== "resourceAbility" || source.spendsHandCard) return null;
  const [, , abilityId, use] = source.optionId.split("@")[0]!.split(":");
  const counters = abilityId ? deps.abilities[abilityId as AbilityId]?.cost?.spendCounters : undefined;
  if (!counters || typeof counters.amount !== "number" || counters.upTo || counters.all) return null;
  const target = counters.target;
  const holder =
    target === undefined || target === "self"
      ? source.instanceId
      : target === "identity"
        ? state.players.find((player) => player.playerId === playerId)?.identity.instanceId
        : undefined;
  const instance = holder ? state.instances[holder] : undefined;
  if (!holder || !instance) return null;
  const earlier = use ? Number(use) - 1 : 0;
  const before =
    (instance.counters[counters.counterType] ?? 0) - (Number.isFinite(earlier) ? earlier : 0) * counters.amount;
  return before < counters.amount ? null : { holder, before, after: before - counters.amount };
}

/** "Web-Shooter 2 → 1": one use's counter change, worded (`PaymentSourceView.counterNote`). */
export function counterNoteOf(
  state: GameState,
  playerId: PlayerId,
  source: PaymentSource,
  deps: EngineDeps,
): string | null {
  const change = counterChangeOf(state, playerId, source, deps);
  return change ? `${cardName(state, change.holder)} ${change.before} → ${change.after}` : null;
}

/** The picked sources' counter changes as one note per holder, first before to last after: "Spider-Ham 3 → 0". */
function counterNotesOf(
  state: GameState,
  playerId: PlayerId,
  picked: readonly PaymentSource[],
  deps: EngineDeps,
): readonly string[] {
  const byHolder = new Map<InstanceId, { before: number; after: number }>();
  for (const source of picked) {
    const change = counterChangeOf(state, playerId, source, deps);
    if (!change) continue;
    const seen = byHolder.get(change.holder);
    byHolder.set(
      change.holder,
      seen
        ? { before: Math.max(seen.before, change.before), after: Math.min(seen.after, change.after) }
        : { before: change.before, after: change.after },
    );
  }
  return [...byHolder].map(([holder, { before, after }]) => `${cardName(state, holder)} ${before} → ${after}`);
}

/** "Helped by Ana: 1 energy, 1 mental", one line per helper in seat order of first pick, from the picked sources. */
function helperLinesOf(sources: readonly PaymentSourceView[]): readonly string[] {
  const byHelper = new Map<string, Record<string, number>>();
  for (const source of sources) {
    if (!source.spent || source.helperName === null) continue;
    const total = byHelper.get(source.helperName) ?? {};
    for (const [type, count] of Object.entries(source.pool)) if (count > 0) total[type] = (total[type] ?? 0) + count;
    byHelper.set(source.helperName, total);
  }
  return [...byHelper].map(([name, pool]) => {
    const words = Object.entries(pool).map(([type, count]) => resourceCount(count, type));
    return t("board.costPart.helpedBy", { name, parts: words.join(", ") || t("board.costPart.nothing") });
  });
}

/**
 * The one line that explains a price the card does not print: "Steve Rogers: 3 → 2". Null when the card costs
 * what it says, which is the overwhelmingly common case and wants no words at all.
 */
function priceNoteFor(state: GameState, playerId: PlayerId, subject: InstanceId, deps: EngineDeps): string | null {
  const price = playCostOf(state, playerId, subject, deps);
  if (!price || price.current === price.printed) return null;
  const names: string[] = [];
  for (const { sourceInstanceId } of price.contributions) {
    if (sourceInstanceId === subject) continue;
    const faceUp = faceUpName(state, sourceInstanceId);
    const name = faceUp && nameShown(state, sourceInstanceId, faceUp);
    if (name && !names.includes(name)) names.push(name);
  }
  const why = names.length > 0 ? `${names.join(", ")}: ` : "";
  return `${why}${price.printed} → ${price.current}`;
}

/** The three typed requirements. `generic` takes any icon, `wild` pays any type. */
const TYPED = ["physical", "mental", "energy"] as const satisfies readonly ResourceIconType[];

/**
 * Typed requirements the selection doesn't cover yet: a wild slot takes only wilds, and the wilds left over count
 * toward any of the other types. This is an *advisory* count for the bar — the engine decides whether
 * a payment works, and a wild spent against one requirement here may be
 * assigned differently when `applyCommand` actually resolves it.
 */
export function outstandingTypes(
  query: Pick<PaymentQuery, "requirement">,
  picked: readonly string[],
  byOption: ReadonlyMap<string, Pick<PaymentSource, "pool">>,
): readonly OwedResource[] {
  const pools = picked.flatMap((optionId) => {
    const source = byOption.get(optionId);
    return source ? [source.pool] : [];
  });
  let wild = pools.reduce((total, pool) => total + pool.wild, 0);

  const short: OwedResource[] = [];
  const wildSlots = query.requirement.wild ?? 0;
  const wildShort = Math.max(0, wildSlots - wild);
  wild = Math.max(0, wild - wildSlots);
  for (const type of TYPED) {
    const need = query.requirement[type];
    if (need <= 0) continue;
    const have = pools.reduce((total, pool) => total + pool[type], 0);
    let missing = need - have;
    if (missing > 0) {
      const covered = Math.min(missing, wild);
      wild -= covered;
      missing -= covered;
    }
    if (missing > 0) short.push({ type, count: missing });
  }
  if (wildShort > 0) short.push({ type: "wild", count: wildShort });
  return short;
}

const poolTotal = (pool: Readonly<Record<string, number>> | undefined): number =>
  pool ? Object.values(pool).reduce((total, count) => total + count, 0) : 0;

/** "2 energy", Spanish "2 Energía": a count of one resource type, in the game's language. */
export function resourceCount(count: number, type: string): string {
  const key = `board.bar.resource.${type}`;
  return t("board.bar.missing", { count, type: Object.hasOwn(en, key) ? t(key as MessageKey) : type });
}

/** The way a card in hand is being spent, or its plain way while it is not. */
export const wayOf = (sources: readonly PaymentSourceView[], id: InstanceId): PaymentSourceView | undefined => {
  const ways = sources.filter((source) => source.instanceId === id);
  return ways.find((way) => way.spent) ?? ways.find((way) => way.kind === "handCard") ?? ways[0];
};
