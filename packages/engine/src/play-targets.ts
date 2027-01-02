/**
 * What a play in hand could be aimed at, and which enemies are kept from it, read before anything is paid: a pure query
 * for a client's card view. It reads the same opening target choices `abilityTargetFault` judges an ability by, so it
 * claims nothing the play itself would not offer.
 */
import type { AbilityId, AnyCard } from "@mc/content";
import type { AbilityCost, AbilityDefinition, EngineDeps } from "./abilities.js";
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
import { firstTargetsOf, openingTargetsOf, readsPayment, type FirstTargets } from "./resolve/target-validity.js";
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

/** What a card in play's own ability could be aimed at before its cost is paid (`abilityTargets`). */
export interface AbilityTargets extends FirstTargets {
  readonly labels: readonly string[];
  /** Status cards that would cancel the ability whole, so that it only removes them (RRG 1.8 p. 26). */
  readonly replacedBy: readonly ("stunned" | "confused")[];
}

/**
 * The costs that leave every enemy and scheme as they were and show the player nothing new. A cost with any other part
 * may defeat a guard, change what can be chosen or turn up a hidden card before the choice, so what the choice would
 * offer is not known until it is paid.
 */
const QUIET_COSTS: ReadonlySet<string> = new Set([
  "exhaustSelf",
  "exhaustIdentity",
  "discardSelf",
  "discardFromHand",
  "damageSelf",
  "spendCounters",
  "resources",
  "resourcesX",
  "resourcesEqualTo",
] as const satisfies readonly (keyof AbilityCost)[]);

const leavesTheTable = (cost: AbilityCost): boolean =>
  Object.entries(cost).every(([part, value]) =>
    value === undefined || QUIET_COSTS.has(part)
      ? true
      : part === "either"
        ? (cost.either ?? []).every(leavesTheTable)
        : part === "conditional" && cost.conditional !== undefined
          ? leavesTheTable(cost.conditional.then) && leavesTheTable(cost.conditional.else)
          : false,
  );

/**
 * What an ability of a card in play would be aimed at, for a client that lets the player point at the target first.
 * Null when it does not open on a target (`firstTargetsOf`), or when paying its cost could change what the choice
 * offers or show the player something they would choose by (Domino's Pistol, 40046, discards the top card of the deck):
 * a target is chosen after the cost is paid (RRG 1.8 "Initiating Abilities", p. 24). Legality is `legalActions`' to
 * say, and the choice itself still is the engine's: this claims only what it would offer as the game stands. A friendly
 * card the payment itself makes a target is not foreseen (C.I.T.T., 17021, readies a character exhausted to pay).
 *
 * While a stun or a confusion would cancel the ability whole, nothing bars a card from it: it may be used even with no
 * valid target, and only the status card goes (RRG 1.8 "Confuse, Confused", p. 13, and "Stun, Stunned", p. 41).
 */
export function abilityTargets(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  cardInstanceId: InstanceId,
  abilityId: AbilityId,
): AbilityTargets | null {
  const definition = deps.abilities[abilityId];
  if (!definition || !leavesTheTable(definition.cost ?? {})) return null;
  const first = firstTargetsOf(state, deps, definition, cardInstanceId, playerId);
  if (!first) return null;
  const labels = definition.label ?? [];
  const replacedBy = labelStatusesCancelling(state, deps, playerId, labels, cardInstanceId).statuses;
  if (replacedBy.length === 0) return { ...first, labels, replacedBy };
  const kept = [...first.barred, ...first.unremovable].map(({ instanceId }) => instanceId);
  const targets = [...first.targets, ...kept];
  return { targets: [...new Set(targets)], each: first.each, barred: [], unremovable: [], labels, replacedBy };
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
