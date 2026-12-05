/**
 * "Each hero discards 2 cards from hand →" (`AbilityCost.eachPlayer.discardFromHand`, Atlantis, community pack
 * `ff-namor-dh`; #1218): every paying player discards N cards of their own choosing from their own hand. The engine
 * takes all picks together in `costChoices[EACH_PLAYER_DISCARD_SLOT]`, exactly N per paying player, and once any are
 * named every paying player's must be listed. `legalActions`' example answers with each hand's first N cards, so before
 * this the board sent that and nobody chose.
 *
 * One paying player is asked at a time, in player order (`eachPlayerCostPayers`, the engine's own list: with
 * `heroesOnly`, only players in hero form), from `eachPlayerDiscardCandidates`; a player with exactly N candidates is
 * filled in without a question. Every seat is one person today (hot-seat), so one person answers for each. This module
 * restates no rule: `applyCommand` stays the only judge of the picks.
 */

import {
  EACH_PLAYER_DISCARD_SLOT,
  eachPlayerCostPayers,
  eachPlayerDiscardCandidates,
  type CostChoices,
  type EngineDeps,
  type GameState,
  type InstanceId,
  type LegalAction,
  type PlayerId,
} from "@mc/engine";
import { actionAbilityCost } from "./cost-choice-model.js";
import { shortFaceUpName } from "./names.js";

/** One paying player's part of the cost. */
export interface EachPlayerDiscardSeat {
  readonly playerId: PlayerId;
  /** The cards this player may discard for it. */
  readonly candidates: readonly InstanceId[];
  /** True when the player must choose among more candidates than the cost takes; false when it is forced. */
  readonly asked: boolean;
}

export interface EachPlayerDiscardChoiceState {
  readonly action: LegalAction;
  readonly source: InstanceId;
  /** Cards each paying player discards. */
  readonly count: number;
  /** Every paying player in player order (asked or forced). */
  readonly seats: readonly EachPlayerDiscardSeat[];
  /** The seat being asked: an index into `seats`, always one with `asked`. */
  readonly index: number;
  readonly picks: Readonly<Record<string, readonly InstanceId[]>>;
}

/** The per-player card count of this action's each-player hand discard, or null when its cost has none. */
export function eachPlayerDiscardCount(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  action: LegalAction["action"],
): number | null {
  return actionAbilityCost(state, deps, playerId, action)?.eachPlayer?.discardFromHand ?? null;
}

/**
 * The cards the player's own choices already spend: every other `costChoices` slot (the cost's own hand discard,
 * in-play picks), never the example command's payment, which the player may not make. The payment that follows is
 * built with these picks reserved, so it cannot take a card this question hands out.
 */
function reservedBy(costChoices: CostChoices | undefined): ReadonlySet<InstanceId> {
  return new Set(
    Object.entries(costChoices ?? {})
      .filter(([slot]) => slot !== EACH_PLAYER_DISCARD_SLOT)
      .flatMap(([, ids]) => ids as readonly InstanceId[]),
  );
}

/**
 * Opens the question for a play or ability use whose cost makes each player discard from their own hand. Null when
 * there is none, or no paying player has a real choice (every hand is forced, so the engine's default stands).
 * `costChoices` are the picks already made for the same cost (its own hand discard): those cards are not candidates.
 */
export function beginEachPlayerDiscardChoice(
  state: GameState,
  deps: EngineDeps,
  action: LegalAction,
  costChoices?: CostChoices,
): EachPlayerDiscardChoiceState | null {
  const ref = action.action;
  if (ref.kind !== "playCard" && ref.kind !== "useAbility") return null;
  const cost = actionAbilityCost(state, deps, action.example.playerId, ref)?.eachPlayer;
  const count = cost?.discardFromHand;
  if (!count) return null;
  const excluded = reservedBy(costChoices);
  const seats = eachPlayerCostPayers(state, cost.heroesOnly).map((player): EachPlayerDiscardSeat => {
    const candidates = eachPlayerDiscardCandidates(state, deps, ref.instanceId, player.playerId, excluded);
    return { playerId: player.playerId, candidates, asked: candidates.length > count };
  });
  const first = seats.findIndex((seat) => seat.asked);
  if (first < 0) return null;
  return { action, source: ref.instanceId, count, seats, index: first, picks: {} };
}

const currentSeat = (choice: EachPlayerDiscardChoiceState): EachPlayerDiscardSeat => choice.seats[choice.index]!;

/** The cards picked so far for the seat being asked. */
export const currentPicks = (choice: EachPlayerDiscardChoiceState): readonly InstanceId[] =>
  choice.picks[currentSeat(choice).playerId] ?? [];

/** Replaces the current seat's picks with these cards: only its candidates, at most `count`, once each. */
export function withEachPlayerPicks(
  choice: EachPlayerDiscardChoiceState,
  ids: readonly string[],
): EachPlayerDiscardChoiceState {
  const seat = currentSeat(choice);
  const picked = [...new Set(ids)].filter((id): id is InstanceId => seat.candidates.includes(id as InstanceId));
  return { ...choice, picks: { ...choice.picks, [seat.playerId]: picked.slice(0, choice.count) } };
}

/** Whether the current seat has picked exactly `count` cards. */
export const seatAnswered = (choice: EachPlayerDiscardChoiceState): boolean =>
  currentPicks(choice).length === choice.count;

/** True when no later seat is asked, so confirming the current one finishes the question. */
export const isLastSeat = (choice: EachPlayerDiscardChoiceState): boolean =>
  !choice.seats.some((seat, i) => i > choice.index && seat.asked);

/** The next asked seat, once the current is answered; the same state otherwise. */
export function advanceEachPlayerDiscard(choice: EachPlayerDiscardChoiceState): EachPlayerDiscardChoiceState {
  if (!seatAnswered(choice) || isLastSeat(choice)) return choice;
  return { ...choice, index: choice.seats.findIndex((seat, i) => i > choice.index && seat.asked) };
}

/**
 * The `costChoices` the picks make: every paying player's cards in player order, the picks of those asked and all the
 * candidates of those forced (the engine wants every player listed once any are).
 */
export function eachPlayerCostChoices(choice: EachPlayerDiscardChoiceState): CostChoices {
  const cards = choice.seats.flatMap((seat) => (seat.asked ? (choice.picks[seat.playerId] ?? []) : seat.candidates));
  return { [EACH_PLAYER_DISCARD_SLOT]: cards };
}

export interface EachPlayerDiscardView {
  /** The hero asked, by short name. */
  readonly heroName: string;
  readonly playerId: PlayerId;
  readonly step: { readonly index: number; readonly total: number };
  readonly count: number;
  readonly candidates: readonly InstanceId[];
  readonly picked: ReadonlySet<InstanceId>;
  readonly canConfirm: boolean;
  readonly isLast: boolean;
}

export function eachPlayerDiscardView(state: GameState, choice: EachPlayerDiscardChoiceState): EachPlayerDiscardView {
  const seat = currentSeat(choice);
  const player = state.players.find((p) => p.playerId === seat.playerId);
  const asked = choice.seats.filter((s) => s.asked);
  return {
    heroName: player ? shortFaceUpName(state, player.identity.instanceId) : seat.playerId,
    playerId: seat.playerId,
    step: { index: asked.indexOf(seat), total: asked.length },
    count: choice.count,
    candidates: seat.candidates,
    picked: new Set(currentPicks(choice)),
    canConfirm: seatAnswered(choice),
    isLast: isLastSeat(choice),
  };
}

/**
 * `costChoices` with the each-player slot rebuilt for these other picks (the cost's own hand discard): the first
 * `count` candidates of every paying player, none of them a card already picked. A probe command built from the
 * example keeps the example's slot, chosen against the example's own pick, which a different pick can collide with.
 * Unchanged when the cost has no each-player hand discard.
 */
export function withFreshEachPlayerSlot(
  state: GameState,
  deps: EngineDeps,
  action: LegalAction,
  costChoices: CostChoices,
): CostChoices {
  const ref = action.action;
  if (ref.kind !== "playCard" && ref.kind !== "useAbility") return costChoices;
  const cost = actionAbilityCost(state, deps, action.example.playerId, ref)?.eachPlayer;
  const count = cost?.discardFromHand;
  if (!count) return costChoices;
  // Also the example's payment: the engine reserves what the command pays with before the each-player picks.
  const base = action.example;
  const paid =
    base.type === "playCard" || base.type === "useAbility"
      ? base.payment.flatMap((p) => ("fromHand" in p ? [p.fromHand] : []))
      : [];
  const excluded = new Set([...reservedBy(costChoices), ...paid]);
  const cards = eachPlayerCostPayers(state, cost.heroesOnly).flatMap((player) =>
    eachPlayerDiscardCandidates(state, deps, ref.instanceId, player.playerId, excluded).slice(0, count),
  );
  return { ...costChoices, [EACH_PLAYER_DISCARD_SLOT]: cards };
}
