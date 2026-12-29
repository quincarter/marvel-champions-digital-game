/**
 * What playing one hand card would do, asked of the engine off the main thread for Inspect's "Right now" lines: who it
 * can be aimed at, what a Tough status would swallow, and what may pay for it. Nothing here decides legality or an
 * outcome: the targets are the options of the engine's own target choice, each outcome is the engine's `preview`, and
 * the sources are `paymentFor`'s. A preview stops at the first hidden card, and anything it cannot see is left out.
 */
import {
  applyCommand,
  cardOf,
  cardsInPlay,
  paymentFor,
  preview,
  type Command,
  type EngineDeps,
  type GameState,
  type InstanceId,
  type OutcomePreview,
} from "@mc/engine";

/** All of a hit's damage a Tough status would swallow on one of the targets. */
export interface ToughOutcome {
  readonly instanceId: InstanceId;
  /** Null when another way of paying could change the number, so none is claimed. */
  readonly amount: number | null;
}

export interface CardOutcomes {
  /** The engine's own target options, in its order. Empty when the play asks for none the client can see. */
  readonly targets: readonly InstanceId[];
  readonly tough: readonly ToughOutcome[];
  /** Whether a card in hand can pay, and the cards in play whose abilities can. Null with nothing to pay. */
  readonly pay: { readonly hand: boolean; readonly inPlay: readonly InstanceId[] } | null;
}

/** An ability that reads how the card was paid may do something else when paid differently. */
const PAYMENT_WORDS = /"(paidWith|paidWithOnly|paidWithOnlyKeyword|overpaid)|paid\./;

/** The most targets asked about one by one: a second preview each. */
const MOST_TARGETS = 8;

function readsPayment(state: GameState, id: InstanceId, deps: EngineDeps): boolean {
  const card = cardOf(state, id);
  const refs = card && "abilities" in card ? card.abilities : [];
  return refs.some((ref) => PAYMENT_WORDS.test(JSON.stringify(deps.abilities[ref.id] ?? null)));
}

/** The prevented and dealt damage a preview reports on `target`. */
function damageOn(result: OutcomePreview, target: InstanceId): { readonly tough: number; readonly dealt: number } {
  let tough = 0;
  let dealt = 0;
  for (const event of result.events) {
    if (event.type === "damagePrevented" && event.targetInstanceId === target && event.reason === "tough")
      tough += event.amount;
    else if (event.type === "damageDealt" && event.targetInstanceId === target) dealt += event.amount;
  }
  return { tough, dealt };
}

/** The sources that can pay for the play, by kind. */
function payOf(
  state: GameState,
  command: Extract<Command, { type: "playCard" }>,
  deps: EngineDeps,
): CardOutcomes["pay"] {
  const query = paymentFor(
    state,
    command.playerId,
    { kind: "playCard", instanceId: command.cardInstanceId },
    command.attachToInstanceId ? { target: command.attachToInstanceId } : {},
    deps,
  );
  if (!query) return null;
  const inPlay: InstanceId[] = [];
  let hand = false;
  for (const source of query.sources) {
    if (source.overpayOnly || !Object.values(source.pool).some((count) => count > 0)) continue;
    if (source.kind === "handCard" || source.spendsHandCard) hand = true;
    else if (!inPlay.includes(source.instanceId)) inPlay.push(source.instanceId);
  }
  return { hand, inPlay };
}

/** `command` is the engine's own example play of a hand card (`LegalAction.example`). */
export function cardOutcomesOf(state: GameState, command: Command, deps: EngineDeps): CardOutcomes {
  const none: CardOutcomes = { targets: [], tough: [], pay: null };
  if (command.type !== "playCard") return none;
  const pay = payOf(state, command, deps);
  const first = preview(state, command, deps);
  const amountKnown = !readsPayment(state, command.cardInstanceId, deps);
  const toughOf = (instanceId: InstanceId, result: OutcomePreview): ToughOutcome | null => {
    const { tough, dealt } = damageOn(result, instanceId);
    return tough > 0 && dealt === 0 ? { instanceId, amount: amountKnown ? tough : null } : null;
  };
  // Only a target choice the engine asks of this player, before anything hidden, says who the card can be aimed at.
  if (first.stop.kind !== "choice" || first.stop.prompt.kind !== "chooseTarget" || first.stop.prompt.purpose)
    return { ...none, pay };
  const played = applyCommand(state, command, deps);
  const choice = played.ok ? played.state.pendingChoice : null;
  if (!played.ok || !choice || choice.playerId !== command.playerId) return { ...none, pay };
  const inPlay = new Set(cardsInPlay(state));
  const options = choice.options.map((option) => option.optionId as InstanceId);
  // Options that are not cards on the table (a card in a pile, a yes or no) are not "targets" to name.
  if (options.length === 0 || options.some((id) => !inPlay.has(id))) return { ...none, pay };
  const tough: ToughOutcome[] = [];
  for (const id of options.slice(0, MOST_TARGETS)) {
    const answer = preview(
      played.state,
      { type: "resolveChoice", playerId: choice.playerId, choiceId: choice.choiceId, selectedOptionIds: [id] },
      deps,
    );
    const outcome = toughOf(id, answer);
    if (outcome) tough.push(outcome);
  }
  return { targets: options, tough, pay };
}
