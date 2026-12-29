/**
 * What a play in hand could be aimed at, and which enemies are kept from it, read before anything is paid: a pure query
 * for a client's card view. It reads the same opening target choices `abilityTargetFault` judges an ability by, so it
 * claims nothing the play itself would not offer.
 */
import type { AnyCard } from "@mc/content";
import { eventActions, eventActionToExplain, paidTypeReads, usableEventActions } from "./actions.js";
import type { AbilityDefinition, EngineDeps } from "./abilities.js";
import { createCtx } from "./ctx.js";
import type { InstanceId, PlayerId } from "./ids.js";
import { cardOf } from "./query.js";
import { labelStatusesCancelling } from "./resolve/ability.js";
import { openingTargetsOf, readsPayment } from "./resolve/target-validity.js";
import { cardsInPlay, printedAbilityRefs, type AttackBar } from "./select.js";
import type { GameState } from "./state.js";

export interface PlayTargets {
  /** Cards in play the play's own target choices offer now, in the engine's order. */
  readonly targets: readonly InstanceId[];
  /** Enemies a choice would offer but for what bars its attacker from them (guard, a rule, a cost). */
  readonly excluded: readonly { readonly instanceId: InstanceId; readonly bar: AttackBar }[];
  /** The labels of the abilities read ("attack", "thwart", "defense"). */
  readonly labels: readonly string[];
  /** Status cards that would cancel the ability whole, so that playing it only removes them (RRG 1.8 p. 26). */
  readonly replacedBy: readonly ("stunned" | "confused")[];
}

/** The Action abilities a play of this event could trigger: the usable ones, else the one that says why not. */
function playedAbilities(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  id: InstanceId,
  card: AnyCard,
): readonly AbilityDefinition[] {
  const ctx = createCtx(state, deps);
  if (eventActions(ctx, card).length === 0) return [];
  const usable = usableEventActions(ctx, card, id, playerId);
  if (usable.length > 0) return usable.map((action) => action.definition);
  const explained = eventActionToExplain(ctx, card, id, playerId);
  return explained ? [explained.definition] : [];
}

/** Null for a card that is not an event with an Action ability (an upgrade's hosts are its play's own targets). */
export function playTargets(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  cardInstanceId: InstanceId,
): PlayTargets | null {
  const card = cardOf(state, cardInstanceId);
  if (!card) return null;
  const abilities = playedAbilities(state, deps, playerId, cardInstanceId, card);
  if (abilities.length === 0) return null;
  const inPlay = new Set(cardsInPlay(state));
  const targets = new Set<InstanceId>();
  const excluded = new Map<InstanceId, AttackBar>();
  const labels = new Set<string>();
  const replacedBy = new Set<"stunned" | "confused">();
  for (const definition of abilities) {
    for (const label of definition.label ?? []) labels.add(label);
    const status = labelStatusesCancelling(state, deps, playerId, definition.label ?? [], cardInstanceId);
    for (const each of status.statuses) replacedBy.add(each);
    const opening = openingTargetsOf(state, deps, definition, cardInstanceId, playerId);
    for (const id of opening.targets) if (inPlay.has(id)) targets.add(id);
    for (const { instanceId, bar } of opening.barred) if (inPlay.has(instanceId)) excluded.set(instanceId, bar);
  }
  return {
    targets: [...targets],
    excluded: [...excluded].flatMap(([instanceId, bar]) => (targets.has(instanceId) ? [] : [{ instanceId, bar }])),
    labels: [...labels],
    replacedBy: [...replacedBy],
  };
}

/**
 * Whether how the play is paid for could change what it does: a reader of the paid resources (`paidTypeReads`: the
 * card's own ability, a rule or a listener on another card), or an ability of the card that reads its payment. A number
 * worked out for one payment is then no promise for another.
 */
export function amountDependsOnPayment(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  cardInstanceId: InstanceId,
): boolean {
  if (paidTypeReads(state, deps, playerId, cardInstanceId).length > 0) return true;
  const card = cardOf(state, cardInstanceId);
  if (!card) return false;
  return printedAbilityRefs(card).some((ref) => {
    const definition = deps.abilities[ref.id] ?? null;
    return readsPayment(definition) || namesPayment(definition);
  });
}

/** A value read by name ("paid.mental") or an overpayment, which `readsPayment` (a cost's own readers) leaves out. */
function namesPayment(value: unknown): boolean {
  if (typeof value === "string") return value.startsWith("paid.") || value.startsWith("overpaid");
  if (value === null || typeof value !== "object") return false;
  const kind = (value as { kind?: unknown }).kind;
  if (typeof kind === "string" && kind.startsWith("overpaid")) return true;
  return Object.values(value).some(namesPayment);
}
