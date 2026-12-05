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
 * The cards the example command already spends (its payment, the cost's own hand discard): not offered here.
 * Latent gap (engine `legal.ts`, `eachPlayerDiscardDefaults`): the example's payment is chosen before the each-player
 * defaults, so a card the engine later reserves for payment can still be a candidate here; `applyCommand` refuses it.
 */
function reservedBy(action: LegalAction): ReadonlySet<InstanceId> {
  const example = action.example;
  if (example.type !== "playCard" && example.type !== "useAbility") return new Set();
  const paid = example.payment.flatMap((p) => ("fromHand" in p ? [p.fromHand] : []));
  return new Set([...paid, ...(example.costChoices?.discard ?? [])]);
}

/**
 * Opens the question for a play or ability use whose cost makes each player discard from their own hand. Null when
 * there is none, or no paying player has a real choice (every hand is forced, so the engine's default stands).
 */
export function beginEachPlayerDiscardChoice(
  state: GameState,
  deps: EngineDeps,
  action: LegalAction,
): EachPlayerDiscardChoiceState | null {
  const ref = action.action;
  if (ref.kind !== "playCard" && ref.kind !== "useAbility") return null;
  const cost = actionAbilityCost(state, deps, action.example.playerId, ref)?.eachPlayer;
  const count = cost?.discardFromHand;
  if (!count) return null;
  const excluded = reservedBy(action);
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
