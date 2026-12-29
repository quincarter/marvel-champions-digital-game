/**
 * What a play in hand could be aimed at, and which enemies are kept from it, read before anything is paid: a pure query
 * for a client's card view. It reads the same opening target choices `abilityTargetFault` judges an ability by, so it
 * claims nothing the play itself would not offer.
 */
import type { AnyCard } from "@mc/content";
import type { AbilityDefinition, EngineDeps } from "./abilities.js";
import {
  eventActions,
  eventActionToExplain,
  paidTypeReads,
  paymentsFromOptionIds,
  usableEventActions,
} from "./actions.js";
import { createCtx } from "./ctx.js";
import type { InstanceId, PlayerId } from "./ids.js";
import { paymentFor } from "./legal.js";
import { cardOf } from "./query.js";
import { labelStatusesCancelling } from "./resolve/ability.js";
import { openingTargetsOf, readsPayment } from "./resolve/target-validity.js";
import { cardsInPlay, controllerOf, printedAbilityRefs, type AttackBar } from "./select.js";
import type { GameState } from "./state.js";

export interface PlayTargets {
  /** Cards in play the play's own target choices offer now, in the engine's order. */
  readonly targets: readonly InstanceId[];
  /** Enemies a choice would offer but for what bars its attacker from them (guard, a rule, a cost). */
  readonly excluded: readonly { readonly instanceId: InstanceId; readonly bar: AttackBar }[];
  /** The labels of the abilities read ("attack", "thwart", "defense"). */
  readonly labels: readonly string[];
  /**
   * Status cards that would cancel the play whole, so that it only removes them (RRG 1.8 p. 26): empty while any
   * ability it could trigger would still resolve.
   */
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
  const read = abilities.map((definition) => ({
    definition,
    cancelledBy: labelStatusesCancelling(state, deps, playerId, definition.label ?? [], cardInstanceId).statuses,
  }));
  // While one ability would still resolve, what a cancelled one could have reached is no part of the play.
  const resolving = read.filter((each) => each.cancelledBy.length === 0);
  for (const { definition } of resolving.length > 0 ? resolving : read) {
    for (const label of definition.label ?? []) labels.add(label);
    const opening = openingTargetsOf(state, deps, definition, cardInstanceId, playerId);
    for (const id of opening.targets) if (inPlay.has(id)) targets.add(id);
    for (const { instanceId, bar } of opening.barred) if (inPlay.has(instanceId)) excluded.set(instanceId, bar);
  }
  return {
    targets: [...targets],
    excluded: [...excluded].flatMap(([instanceId, bar]) => (targets.has(instanceId) ? [] : [{ instanceId, bar }])),
    labels: [...labels],
    replacedBy: resolving.length > 0 ? [] : [...new Set(read.flatMap((each) => each.cancelledBy))],
  };
}

/** What a play of a hand card may be paid with, and whether that choice could change what it does. */
export interface PlayPayment {
  /** The cards that could pay part of it now, each once per player and place (`paymentFor`'s sources). */
  readonly sources: readonly {
    readonly instanceId: InstanceId;
    /** Whose hand it is spent from, or who controls it. */
    readonly playerId: PlayerId;
    readonly fromHand: boolean;
  }[];
  /** A number worked out for one payment is then no promise for another. */
  readonly amountDependsOnPayment: boolean;
}

/** Which play `playPayment` is asked about. */
export interface PlayPaymentQuestion {
  readonly playerId: PlayerId;
  readonly cardInstanceId: InstanceId;
  /** Where an upgrade would be put, which prices it; absent for a card that goes nowhere in particular. */
  readonly attachTo?: InstanceId;
}

/**
 * The payment side of a play, in one read: heavy next to `playTargets` (it prices every source and probes payments), so
 * a client asks it where the engine runs.
 */
export function playPayment(state: GameState, deps: EngineDeps, question: PlayPaymentQuestion): PlayPayment {
  const { playerId, cardInstanceId, attachTo } = question;
  const query = paymentFor(
    state,
    playerId,
    { kind: "playCard", instanceId: cardInstanceId },
    attachTo ? { target: attachTo } : {},
    deps,
  );
  const sources = new Map<string, PlayPayment["sources"][number]>();
  let changedBySource = false;
  for (const source of query?.sources ?? []) {
    if (!Object.values(source.pool).some((count) => count > 0)) continue;
    const [spent] = source.kind === "resourceAbility" ? paymentsFromOptionIds([source.optionId]) : [];
    const abilityId = spent && ("ability" in spent ? spent.ability.abilityId : spent.whenSpent?.abilityId);
    if (abilityId && !onlyGenerates(deps.abilities[abilityId])) changedBySource = true;
    // Never part of the cost: it is not one of the things to pay from.
    if (source.overpayOnly) continue;
    const fromHand = source.kind === "handCard" || source.spendsHandCard === true;
    const owner = state.players.find((player) => player.hand.includes(source.instanceId))?.playerId;
    sources.set(`${source.instanceId}:${fromHand}`, {
      instanceId: source.instanceId,
      playerId: owner ?? controllerOf(state, source.instanceId) ?? playerId,
      fromHand,
    });
  }
  return {
    sources: [...sources.values()],
    amountDependsOnPayment: changedBySource || cardReadsPayment(state, deps, playerId, cardInstanceId),
  };
}

/**
 * Whether a resource ability does nothing but make resources: its whole cost is exhausting or discarding its own card
 * or spending its own counters. Anything else (Cybernetic Arm's added damage, Grim Resolve's damage to the hero) can
 * change what the card paid for does.
 */
function onlyGenerates(definition: AbilityDefinition | undefined): boolean {
  if (!definition || definition.effects.length > 0) return false;
  return Object.entries(definition.cost ?? {}).every(([part]) => {
    if (part === "exhaustSelf" || part === "discardSelf") return true;
    return part === "spendCounters" && (definition.cost?.spendCounters?.target ?? "self") === "self";
  });
}

/** A reader of the paid resources: a rule or listener on another card (`paidTypeReads`), or the card's own ability. */
function cardReadsPayment(state: GameState, deps: EngineDeps, playerId: PlayerId, cardInstanceId: InstanceId): boolean {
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
