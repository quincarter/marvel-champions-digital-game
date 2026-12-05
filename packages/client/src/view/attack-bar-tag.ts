import { attackTargetBars, type EngineDeps, type GameState, type InstanceId, type PlayerId } from "@mc/engine";
import { cardName } from "./ability-refusal.js";
import type { IllegalReason } from "./highlights.js";

/** The engine's refusal of an event with nothing it may aim at (`actions.ts` `eventActionFault`). */
const NO_TARGET = "this event has no valid target";

/**
 * The card a hand card's "no target" tag names instead (issue #1241): an "(attack)" event refused for want of a target,
 * when every enemy its own target choice would offer is barred to its attacker by the same card. Face the Past ("You
 * cannot attack the villain this phase") with no minion in play read "No target", and the player could not tell why.
 * The bars are the engine's (`attackTargetBars`): a "cannot attack" rule's card or an engaged guard minion, read for
 * the event's own query and attacker (an "(attack)" ability attacks with its controller's identity, RRG 1.8 "Labeled
 * Ability", p. 26). Null when anything else is a cause (an unpayable attack cost, a rule with no card, two cards, an
 * enemy the event may not aim at anyway), so the tag stays the engine's own.
 */
export function attackBarTagOf(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  instanceId: InstanceId,
  reason: IllegalReason | undefined,
): string | null {
  if (reason?.code !== "no_valid_target" || reason.message.toLowerCase() !== NO_TARGET) return null;
  const instance = state.instances[instanceId];
  const card = instance ? state.cardPool[instance.cardId as string] : undefined;
  if (!card || card.type !== "event") return null;
  // An event with more than one action is refused only when each is, perhaps each for its own reason: not named.
  const actions = card.abilities.filter((ref) => deps.abilities[ref.id]?.trigger.kind === "action");
  if (actions.length !== 1) return null;
  const bars = attackTargetBars(state, deps, deps.abilities[actions[0]!.id], instanceId, playerId);
  if (!bars || bars.length === 0) return null;
  const by = new Set(bars.map((bar) => (bar && bar.kind !== "cost" ? bar.byInstanceId : null)));
  const [only] = by;
  return by.size === 1 && only ? cardName(state, only) : null;
}

/** `attackBarTagOf` for each hand card that has one. */
export function attackBarTagsOf(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  hand: readonly InstanceId[],
  unplayable: ReadonlyMap<InstanceId, IllegalReason>,
): ReadonlyMap<InstanceId, string> {
  const tags = new Map<InstanceId, string>();
  for (const id of hand) {
    const tag = attackBarTagOf(state, deps, playerId, id, unplayable.get(id));
    if (tag) tags.set(id, tag);
  }
  return tags;
}
