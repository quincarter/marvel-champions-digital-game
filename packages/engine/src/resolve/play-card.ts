/** Playing a player card: entering play, resolving an event's abilities, discarding it. */

import type { AbilityId } from "@mc/content";
import { type Ctx, emit, moveCard, popFrame, pushFrames, setFrame, updateInstance } from "../ctx.js";
import type { FrameId, InstanceId, PlayerId } from "../ids.js";
import { discardZoneFor, locateCard, mustCardOf, mustInstance, mustPlayer, scenarioPlayAreaOf } from "../query.js";
import { attachedOnlyWhileInPlay, cardsInPlay, controllerOf, PLAYED_VIA_SLOT, printedAbilityRefs } from "../select.js";
import {
  PAID_AS_PREFIX,
  PAID_CARDS_SLOT,
  PAID_IN_PLAY_CARDS_SLOT,
  paymentVarsIn,
  PLAYED_DAMAGED_ENEMIES_SLOT,
  PLAYED_THREAT_REMOVED_FROM_SLOT,
  type Bindings,
  type StackFrame,
  type UndeclaredWilds,
  type Vars,
} from "../stack.js";
import { PLAYED_DAMAGED_ENEMIES_RESULT, PLAYED_SCHEMES_RESULT, type TriggerEvent } from "../trigger-events.js";
import { RESOURCE_TYPES, TYPED_RESOURCES, type ResourceType, type TypedResource } from "../resources.js";
import type { EngineDeps } from "../abilities.js";
import type { GameState } from "../state.js";
import { additionalPlayCostOf, type PlayOrigin, uncountPlay } from "../actions.js";
import {
  endCardPlayEffects,
  endUntilCardPlayedEffects,
  expireCardResolutionEffects,
  expirePaidForEffects,
  lapseCardPlayEffects,
  placeExhausted,
} from "../effects.js";
import { COST_NOT_PAID_VAR } from "../cost-damage.js";
import { recordAbilityUse } from "./ability.js";
import { settleUpgradeControl } from "./attach.js";
import { checkDefeats } from "./defeat.js";
import { declareWildTypes } from "./declare-wilds.js";
import { enterPlay, playerSideSchemeEntersPlay, schemeEntryThreat } from "./enter-play.js";
import { placeInScenarioPlayArea } from "./game-areas.js";
import { abilityFrame, announce, base, pushEffects, type Frame, pushEvent, pushEvents } from "./frames.js";
import { candidatesFor, eachTimeEffectsFor, heard } from "./triggers.js";

/** The play's origin as its trigger events carry it (`TriggerEvent cardPlayed.from` / `countsAsFrom`). */
const playedFromOf = (frame: Frame<"playCard">): Pick<PlayOrigin, "from" | "countsAsFrom"> => ({
  from: frame.playedFrom?.from ?? "hand",
  ...(frame.playedFrom?.countsAsFrom ? { countsAsFrom: frame.playedFrom.countsAsFrom } : {}),
});

export function pushPlayCardFrame(
  ctx: Ctx,
  id: InstanceId,
  playerId: PlayerId,
  attachToInstanceId: InstanceId | null,
  triggered?: {
    readonly triggeredAbilityId: AbilityId;
    readonly event: TriggerEvent | null;
    readonly eventFrameId: FrameId | null;
  },
  cost?: {
    readonly bindings: Bindings;
    readonly vars: Vars;
    /** The payment's wilds are the player's to declare before the card does anything (docs/phase7-wave8.md §3.62). */
    readonly undeclaredWilds?: UndeclaredWilds;
  },
  controllerId: PlayerId = playerId,
  /** `playCard.into`: the in-play scenario area the card is played into (docs/phase7-wave8.md §3.34). */
  intoScenarioPlayArea?: string,
  /** Where the card was played from (`PlayOrigin`, `playOriginOf`); absent, from the hand. */
  playedFrom: PlayOrigin = { from: "hand" },
): void {
  pushFrames(ctx, [
    {
      ...base(ctx),
      kind: "playCard",
      instanceId: id,
      playerId,
      controllerId,
      ...(intoScenarioPlayArea !== undefined ? { intoScenarioPlayArea } : {}),
      playedFrom,
      attachToInstanceId,
      stage: "enterPlay",
      triggeredAbilityId: triggered?.triggeredAbilityId ?? null,
      event: triggered?.event ?? null,
      eventFrameId: triggered?.eventFrameId ?? null,
      effectsCancelled: false,
      bindings: cost?.bindings ?? {},
      vars: cost?.vars ?? {},
      ...(cost?.undeclaredWilds ? { undeclaredWilds: cost.undeclaredWilds } : {}),
    },
  ]);
}

/**
 * "It enters play exhausted" (Med Lab 38028; docs/phase7-wave6.md §3.57): placed exhausted as it enters play, before
 * its "enters play" windows, so an "after this enters play" ability already sees it exhausted. Logged as a
 * `cardExhausted`, but announced as nothing: the card was not exhausted by an effect or a cost.
 */
function entersExhausted(ctx: Ctx, frame: Frame<"playCard">): void {
  if (frame.entersExhausted === true) placeExhausted(ctx, frame.instanceId);
}

/** The play's interrupt window (`cardBeingPlayed`), opened only when something listens for it. */
function openBeingPlayedWindow(ctx: Ctx, frame: Frame<"playCard">): void {
  const paidCards = frame.bindings[PAID_CARDS_SLOT];
  const paidInPlayCards = frame.bindings[PAID_IN_PLAY_CARDS_SLOT];
  const beingPlayed: TriggerEvent = {
    kind: "cardBeingPlayed",
    instanceId: frame.instanceId,
    playerId: frame.playerId,
    ...playedFromOf(frame),
    ...(paidCards && paidCards.length > 0 ? { paidCards } : {}),
    ...(paidInPlayCards && paidInPlayCards.length > 0 ? { paidInPlayCards } : {}),
  };
  if (heard(ctx.state, ctx.deps, beingPlayed)) pushEvent(ctx, beingPlayed);
}

/**
 * The resource types among the resources paid toward a play's cost (`TriggerEvent cardPaidFor.paidTypes`), from the
 * play's `paid.*` vars: each wild as its player declared it where the payment recorded declared types (`paid.as.*`),
 * otherwise each resource as generated, a wild as `"wild"`. Empty when the cost took nothing (`paid.count` 0: RRG 1.8
 * "Cost", p. 13, overpaid resources "were not paid for that cost"; FAQ "Unstoppable Force (#6)", p. 60). A
 * `paidUsing` listener is a reader of the payment (`paidUsingTypesHeard`), so when one is in force the paid set is
 * recorded (the player chooses it where it matters: FFG ruling May 16, 2024, #187) and only its types are listed.
 * Without any reader nothing reads these types, so the types as generated stand in.
 */
export function paidResourceTypes(vars: Vars): readonly ResourceType[] {
  if ((vars["paid.count"] ?? vars["paid.total"] ?? 0) <= 0) return [];
  const declared = RESOURCE_TYPES.some((type) => vars[`${PAID_AS_PREFIX}${type}`] !== undefined);
  return RESOURCE_TYPES.filter((type) => (vars[declared ? `${PAID_AS_PREFIX}${type}` : `paid.${type}`] ?? 0) > 0);
}

/**
 * How many of the resources paid toward a play's cost were each type (`TriggerEvent cardPaidFor.paidAmounts`, issue
 * #1230), read as `paidResourceTypes` reads the types: the declared `paid.as.*` where recorded, otherwise as generated.
 * Only types with at least 1; empty when the cost took nothing. A `paidAmountOf` listener is a reader of the payment
 * (`paidAmountTypesHeard`), so when one is in force the declared paid set is what is counted.
 */
export function paidResourceAmounts(vars: Vars): { readonly [type in ResourceType]?: number } {
  if ((vars["paid.count"] ?? vars["paid.total"] ?? 0) <= 0) return {};
  const declared = RESOURCE_TYPES.some((type) => vars[`${PAID_AS_PREFIX}${type}`] !== undefined);
  const amounts: { [type in ResourceType]?: number } = {};
  for (const type of RESOURCE_TYPES) {
    const amount = vars[declared ? `${PAID_AS_PREFIX}${type}` : `paid.${type}`] ?? 0;
    if (amount > 0) amounts[type] = amount;
  }
  return amounts;
}

/** `cardPaidFor.paidAmounts`, left out when the cost took nothing. */
const paidAmountsOf = (vars: Vars): { readonly paidAmounts?: { readonly [type in ResourceType]?: number } } => {
  const paidAmounts = paidResourceAmounts(vars);
  return Object.keys(paidAmounts).length > 0 ? { paidAmounts } : {};
};

/** The `EventPattern` fields that read a `cardPaidFor` payment: `paidUsing`, and `paidAmountOf` (issue #1230). */
const PAID_READER_FIELD = /"paid(?:Using|AmountOf)"/;

/** Whether an ability definition or a lasting effect names either of those anywhere: a cheap gate before probing. */
const mentionsPaidUsing = (value: unknown): boolean => PAID_READER_FIELD.test(JSON.stringify(value ?? null));

/**
 * The abilities of a registry that may listen with `paidUsing`: those whose definition names it (its own trigger, or an
 * ability it grants written inline), and those naming one of them by id (a grant by id). Read once per registry.
 */
const PAID_USING_ABILITIES = new WeakMap<EngineDeps["abilities"], ReadonlySet<string>>();
function paidUsingAbilities(deps: EngineDeps): ReadonlySet<string> {
  const known = PAID_USING_ABILITIES.get(deps.abilities);
  if (known) return known;
  const entries = Object.entries(deps.abilities).map(([id, definition]) => [id, JSON.stringify(definition ?? null)]);
  const listeners = new Set(entries.filter(([, text]) => PAID_READER_FIELD.test(text!)).map(([id]) => id!));
  const granting = entries.filter(([, text]) => [...listeners].some((id) => text!.includes(`"${id}"`)));
  const found: ReadonlySet<string> = new Set([...listeners, ...granting.map(([id]) => id!)]);
  PAID_USING_ABILITIES.set(deps.abilities, found);
  return found;
}

/**
 * Whether this game can hear a `paidUsing` pattern at all: a card in it (any zone: an event in hand may answer, a card
 * may enter play) prints an ability that may listen, or a lasting effect names one. Read once per `instances` record,
 * so a registry that holds a pack's listener costs a play nothing in a game without its cards (review of #1175).
 */
const GAME_HEARS_PAID_USING = new WeakMap<GameState["instances"], boolean>();
export function gameHearsPaidUsing(state: GameState, deps: EngineDeps): boolean {
  const abilities = paidUsingAbilities(deps);
  if (abilities.size === 0) return false;
  if (
    state.lastingEffects.some((effect) => {
      const text = JSON.stringify(effect);
      return PAID_READER_FIELD.test(text) || [...abilities].some((id) => text.includes(`"${id}"`));
    })
  )
    return true;
  const cached = GAME_HEARS_PAID_USING.get(state.instances);
  if (cached !== undefined) return cached;
  const cardIds = new Set(Object.values(state.instances).map((instance) => instance.cardId));
  const hears = [...cardIds].some((cardId) => {
    const card = state.cardPool[cardId];
    return card !== undefined && printedAbilityRefs(card).some((ref) => abilities.has(ref.id));
  });
  GAME_HEARS_PAID_USING.set(state.instances, hears);
  return hears;
}

/**
 * The resource types some ability in force reads of `playerId`'s payment for `instanceId` through
 * `EventPattern.paidUsing` ("after you pay for an event using a [energy] resource", Neptune's Trident; issue #1175):
 * each type whose `cardPaidFor` would be answered by a listener that does not answer the same play paid with nothing
 * typed. These are payment readers (`paidTypeReads`), so when more is generated than the cost takes and the paid
 * resources could differ in that type, the player says which were paid (`choosePaidResources`) and declares any wild
 * (`declareWildTypes`): RRG 1.8 "Cost" (p. 13), overpaid resources "were not paid for that cost"; FFG ruling May 16,
 * 2024 (#187), the player chooses which resources pay and which overpay.
 */
export function paidUsingTypesHeard(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  instanceId: InstanceId,
  /**
   * Where the card is played from, as `raisePaidFor` will publish it (`playedFromOf`): a listener narrowed to a play
   * from the discard pile or a deck top (`eventIs.from`) reads the payment only for such a play, and must be found
   * here for it, or a mixed overpayment would record no paid set and the event would list every type generated.
   */
  origin: Pick<PlayOrigin, "from" | "countsAsFrom"> = { from: "hand" },
): readonly TypedResource[] {
  if (
    !gameHearsPaidUsing(state, deps) &&
    !state.lastingEffects.some((effect) => effect.kind === "eachTime" && mentionsPaidUsing(effect.on))
  )
    return [];
  const probe = paidForProbe(state, deps, playerId, instanceId, origin);
  // The amounts are held at one of every type, so a listener that also counts one (`paidAmountOf`) is found here too.
  const untyped = probe([], EVERY_TYPE_PAID_ONCE);
  return TYPED_RESOURCES.filter((type) =>
    [...probe([type], EVERY_TYPE_PAID_ONCE)].some((listener) => !untyped.has(listener)),
  );
}

/**
 * The resource types some ability in force counts in `playerId`'s payment for `instanceId` through
 * `EventPattern.paidAmountOf` ("after you spend X [mental] resources on an upgrade", Find Invisible Components; issue
 * #1230): each type whose `cardPaidFor` with 1 paid resource of it would be answered by a listener that does not
 * answer the same play paid with nothing. These read the amount (`PaidTypesRead amountOf`), so a wild that could change
 * the count is the player's to declare, and the paid set the player's to choose when overpaid resources could differ.
 */
export function paidAmountTypesHeard(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  instanceId: InstanceId,
  origin: Pick<PlayOrigin, "from" | "countsAsFrom"> = { from: "hand" },
): readonly TypedResource[] {
  if (
    !gameHearsPaidUsing(state, deps) &&
    !state.lastingEffects.some((effect) => effect.kind === "eachTime" && mentionsPaidUsing(effect.on))
  )
    return [];
  const probe = paidForProbe(state, deps, playerId, instanceId, origin);
  // The types are held at every type, so a listener that also names one (`paidUsing`) is found here too.
  const unpaid = probe(TYPED_RESOURCES, {});
  return TYPED_RESOURCES.filter((type) =>
    [...probe(TYPED_RESOURCES, { [type]: 1 })].some((listener) => !unpaid.has(listener)),
  );
}

/**
 * The amounts the payment-reader probe holds still while it varies the types (`paidUsingTypesHeard`): one of every
 * typed resource. A listener may require both a type paid (`paidUsing`) and an amount of a type (`paidAmountOf`); each
 * probe varies its own field with the other satisfied for any type, so such a listener is found as a reader of both
 * (issue #1230). A wild is left out, as `paidUsing` accepts a paid `"wild"` for any type.
 */
const EVERY_TYPE_PAID_ONCE: { readonly [type in ResourceType]?: number } = Object.fromEntries(
  TYPED_RESOURCES.map((type) => [type, 1]),
);

/** The listeners (each-time effects and triggered abilities) a `cardPaidFor` for this play paid as given would reach. */
function paidForProbe(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  instanceId: InstanceId,
  origin: Pick<PlayOrigin, "from" | "countsAsFrom">,
) {
  return (
    paidTypes: readonly ResourceType[],
    paidAmounts?: { readonly [type in ResourceType]?: number },
  ): ReadonlySet<unknown> => {
    const event: TriggerEvent = {
      kind: "cardPaidFor",
      instanceId,
      playerId,
      from: origin.from,
      ...(origin.countsAsFrom ? { countsAsFrom: origin.countsAsFrom } : {}),
      paidTypes,
      ...(paidAmounts ? { paidAmounts } : {}),
    };
    const found = new Set<unknown>(eachTimeEffectsFor(state, deps, event));
    for (const timing of ["interrupt", "response"] as const) {
      for (const forced of [true, false]) {
        for (const c of candidatesFor(state, deps, event, timing, forced)) found.add(`${c.instanceId}/${c.abilityId}`);
      }
    }
    return found;
  };
}

/**
 * "After you pay for an event using a [energy] resource" (`cardPaidFor`, issue #1175): pushed once, when an ability
 * hears it, before anything else of the play resolves. RRG 1.8 "Initiating Abilities" (p. 24): the costs are paid at
 * step 5 and a response resolves "immediately after that triggering condition becomes true", so its window comes
 * before the play's interrupt window (step 6) and the card's resolution (step 7). True when it was pushed: the frame
 * comes back to its stage once the window has resolved.
 */
function raisePaidFor(ctx: Ctx, frame: Frame<"playCard">): boolean {
  if (frame.paidForRaised) return false;
  const paidCards = frame.bindings[PAID_CARDS_SLOT];
  const paidInPlayCards = frame.bindings[PAID_IN_PLAY_CARDS_SLOT];
  const paidFor: TriggerEvent = {
    kind: "cardPaidFor",
    instanceId: frame.instanceId,
    playerId: frame.playerId,
    ...playedFromOf(frame),
    paidTypes: paidResourceTypes(frame.vars),
    ...paidAmountsOf(frame.vars),
    ...(paidCards && paidCards.length > 0 ? { paidCards } : {}),
    ...(paidInPlayCards && paidInPlayCards.length > 0 ? { paidInPlayCards } : {}),
  };
  if (!heard(ctx.state, ctx.deps, paidFor)) return false;
  setFrame(ctx, { ...frame, paidForRaised: true });
  announce(ctx, paidFor);
  return true;
}

/**
 * A play whose cost an interrupt left unpaid as it was paid (`COST_NOT_PAID_VAR`: a status card replaced, damage
 * prevented, an attack not made; issue #1235): the card never reaches step 7 of "Initiating Abilities" (RRG 1.8, p. 24),
 * so it is not played and does not enter play. It goes from the table to its owner's discard pile, and what was paid
 * stays paid. FFG ruling October 12, 2026 - Ruling 5 (the Defender of the Nine Realms exception: a cost that fails
 * while it is paid "fizzles and it's discarded"; older rulings #42, #52, #111 agree); owner's decision #1217 (what was
 * done stays done). "Not played" is a reading: RRG 1.8's "still considered played" (Cancel p. 11, Limits p. 27, Max
 * p. 28) covers a canceled card, not an unpaid one. So no `cardPaidFor`, no play window, no `cardPlayed` trigger
 * event (the log's `cardPlayed` from `commitPlay` stays as the attempt: `plays-made.ts withoutAbandonedPlays`), and the
 * effects waiting on "the next card you play" keep waiting; those tied to this play lapse.
 */
function abandonUnpaidPlay(ctx: Ctx, frame: Frame<"playCard">): void {
  // No wild of an abandoned play is ever declared, at `done` either (#1248 review).
  const { undeclaredWilds: _undeclared, ...rest } = frame;
  setFrame(ctx, { ...rest, stage: "done", delayedFired: true, answer: null });
  uncountPlay(ctx, frame.playerId, frame.instanceId);
  emit(ctx, { type: "playCostNotPaid", instanceId: frame.instanceId, playerId: frame.playerId });
  if (locateCard(ctx.state, frame.instanceId)?.kind !== "resolving") return;
  moveCard(ctx, frame.instanceId, discardZoneFor(ctx.state, frame.instanceId), "top");
  const ownerId = mustInstance(ctx.state, frame.instanceId).ownerId;
  if (ownerId && mustInstance(ctx.state, frame.instanceId).controllerId !== ownerId) {
    updateInstance(ctx, frame.instanceId, (i) => ({ ...i, controllerId: ownerId }));
  }
}

export function executePlayCardFrame(ctx: Ctx, frame: Frame<"playCard">): void {
  const card = mustCardOf(ctx.state, frame.instanceId);
  // An unpaid play is abandoned at `enterPlay` with no wild to declare (issue #1235).
  const abandoning = frame.stage === "enterPlay" && (frame.vars[COST_NOT_PAID_VAR] ?? 0) > 0;
  if (frame.undeclaredWilds && !abandoning) return declareWildTypes(ctx, frame, frame.playerId, frame.undeclaredWilds);
  switch (frame.stage) {
    case "enterPlay": {
      // RRG 1.8 "Initiating Abilities" (p. 24): through step 6 the card is faceup on the table, not in play; it enters
      // play at step 7, and an interrupt to its play resolves "just before that triggering condition becomes true".
      // So a non-event's play interrupt window ("When you play a card, cancel its effects and discard it",
      // Spellcasting 57063) opens here, before it enters play; an event's opens in `effects`, before its abilities.
      updateInstance(ctx, frame.instanceId, (i) => ({ ...i, controllerId: frame.controllerId, faceup: true }));
      if ((frame.vars[COST_NOT_PAID_VAR] ?? 0) > 0) return abandonUnpaidPlay(ctx, frame);
      if (raisePaidFor(ctx, frame)) return;
      if (card.type === "event") {
        setFrame(ctx, { ...frame, stage: "effects" });
        return;
      }
      // A frame saved at this stage before the window moved ahead of entering play takes this path too: same order.
      setFrame(ctx, { ...frame, stage: "beingPlayed" });
      openBeingPlayedWindow(ctx, frame);
      return;
    }
    case "beingPlayed": {
      setFrame(ctx, { ...frame, stage: "discardEvent" });
      // Its play cancelled (RRG 1.8 "Cancel", p. 11: "Only the effects are prevented from initiating"), the card never
      // enters play: no "enters play" windows, no attaching, no leaves-play on the way out. It goes from the table to
      // its owner's discard pile (unless the cancel already put it somewhere), its owner's to control again. A card
      // the window moved off the table (its player defeated, `defeat.ts` sweeping their resolving cards) does not
      // enter play either: there is no card left to put there, as `discardEvent` reads it for an event.
      // RRG 1.8 "Cancel" p. 11, "Limit" p. 27, "Max" p. 28: a card whose play is cancelled is still considered played
      // (cardPlayed fires), but it never enters play, so its enters-play responses do not trigger ("Abilities dependent
      // on the canceled effect cannot trigger").
      const onTable = locateCard(ctx.state, frame.instanceId)?.kind === "resolving";
      if (frame.effectsCancelled || !onTable) {
        // "After that card is played" (`LastingDuration endOfCardPlay`, issue #1208): a canceled card is still played
        // (RRG 1.8 "Cancel", p. 11), so that waits for this play's `cardPlayed` as usual; a card moved off the table
        // (its player defeated) was never played, and it lapses.
        if (!onTable) lapseCardPlayEffects(ctx, frame.frameId);
        if (onTable) moveCard(ctx, frame.instanceId, discardZoneFor(ctx.state, frame.instanceId), "top");
        const ownerId = mustInstance(ctx.state, frame.instanceId).ownerId;
        if (ownerId && mustInstance(ctx.state, frame.instanceId).controllerId !== ownerId) {
          updateInstance(ctx, frame.instanceId, (i) => ({ ...i, controllerId: ownerId }));
        }
        return;
      }
      // "As an additional cost to play this upgrade, …" (`additionalCostToPlay`, box-heroes B3.1): already paid.
      const additional = additionalPlayCostOf(ctx.state, ctx.deps, frame.instanceId);
      let hostless = false;
      switch (card.type) {
        case "ally":
        case "support":
          // Played into an in-play scenario area (the mission area, MC45 p. 5; docs/phase7-wave8.md §3.34): in play
          // under no player's control. Still this player's play, so its entering play is announced for them.
          if (
            frame.intoScenarioPlayArea === undefined ||
            placeInScenarioPlayArea(ctx, frame.instanceId, frame.intoScenarioPlayArea) !== "entered"
          )
            moveCard(ctx, frame.instanceId, { kind: "playArea", playerId: frame.controllerId });
          entersExhausted(ctx, frame);
          enterPlay(ctx, frame.instanceId, frame.controllerId);
          break;
        case "upgrade": {
          // An upgrade with no "attach to" text played into an in-play scenario area (`playCard.into`) is in the area
          // attached to nothing and under no player's control: the play names no host for it (`playCard` in `actions.ts`).
          if (
            frame.intoScenarioPlayArea !== undefined &&
            frame.attachToInstanceId === null &&
            placeInScenarioPlayArea(ctx, frame.instanceId, frame.intoScenarioPlayArea, true) === "entered"
          ) {
            entersExhausted(ctx, frame);
            enterPlay(ctx, frame.instanceId, frame.controllerId);
            break;
          }
          // "Cannot be attached to cards unless it is in play" (`attachedOnlyWhileInPlay`; community pack `yondu-dh`, Yaka
          // Arrow): played from hand it enters play attached to nothing, in its controller's play area, as an upgrade
          // with no "attach to" text is placed "near a player's identity card" (RRG 1.8 "Upgrade", p. 46). The host a
          // play names by default (the identity) is not used, nor a host the play names: played into an in-play
          // scenario area on a card there, it is in that area attached to nothing, as an upgrade with no "attach to"
          // text played there is (above).
          if (attachedOnlyWhileInPlay(ctx.state, frame.instanceId, ctx.deps)) {
            if (
              frame.intoScenarioPlayArea === undefined ||
              placeInScenarioPlayArea(ctx, frame.instanceId, frame.intoScenarioPlayArea, true) !== "entered"
            )
              moveCard(ctx, frame.instanceId, { kind: "playArea", playerId: frame.controllerId });
            entersExhausted(ctx, frame);
            enterPlay(ctx, frame.instanceId, frame.controllerId);
            break;
          }
          const host = frame.attachToInstanceId ?? mustPlayer(ctx.state, frame.controllerId).identity.instanceId;
          // "Attach Hunted to that minion" (`additionalCostToPlay.attachToSlot`, box-heroes B3.1): the host is the card
          // the play's additional cost put into play. Gone again before the upgrade enters (its quickstrike attack met
          // retaliate), the upgrade has no host and is discarded (RRG 1.8 "Attach To", p. 8), its effects unresolved.
          if (additional?.attachToSlot !== undefined && !cardsInPlay(ctx.state).includes(host)) {
            hostless = true;
            emit(ctx, { type: "playedUpgradeHasNoHost", instanceId: frame.instanceId, playerId: frame.playerId });
            moveCard(ctx, frame.instanceId, discardZoneFor(ctx.state, frame.instanceId), "top");
            const ownerId = mustInstance(ctx.state, frame.instanceId).ownerId;
            updateInstance(ctx, frame.instanceId, (i) => ({ ...i, controllerId: ownerId }));
            break;
          }
          moveCard(ctx, frame.instanceId, { kind: "attachment", hostInstanceId: host });
          // RRG 1.8 p. 31: on a card another player controls, that player controls it from the moment it is attached,
          // so the enter-play checks (restricted) count it for them.
          settleUpgradeControl(ctx, frame.instanceId, frame.controllerId);
          // On a card in an in-play scenario area it is in the area with its host, "under no player's control" (MC45
          // p. 5; docs/phase7-wave8.md §3.34). Its owner is unchanged, so it leaves play to their discard pile.
          if (scenarioPlayAreaOf(ctx.state, host) !== null)
            updateInstance(ctx, frame.instanceId, (i) => ({ ...i, controllerId: null }));
          entersExhausted(ctx, frame);
          enterPlay(ctx, frame.instanceId, controllerOf(ctx.state, frame.instanceId) ?? frame.controllerId);
          break;
        }
        case "player_side_scheme":
          // Played into an in-play scenario area (`playCard.into`): there in place of the villain's play area, under
          // no player's control, entering play as it does anywhere (`playerSideSchemeEntersPlay`): its "enters play"
          // windows open with its starting threat and hinder already on it (RRG 1.8 "Player Side Scheme", p. 34).
          if (
            frame.intoScenarioPlayArea !== undefined &&
            placeInScenarioPlayArea(ctx, frame.instanceId, frame.intoScenarioPlayArea, true) === "entered"
          ) {
            enterPlay(ctx, frame.instanceId, frame.playerId);
            pushEvent(ctx, {
              kind: "placeThreat",
              schemeInstanceId: frame.instanceId,
              amount: schemeEntryThreat(ctx, frame.instanceId),
              sourceInstanceId: null,
              entering: true,
            });
            break;
          }
          playerSideSchemeEntersPlay(ctx, frame.instanceId, frame.controllerId, frame.playerId);
          break;
        default:
          break;
      }
      // "… and stun it": the effects of the card's additional cost to play resolve as it enters play, above its
      // "enters play" windows, with the cost's bindings and the playing player as "you". An event's play has only
      // its Action's effects.
      if (additional && additional.effects.length > 0 && !hostless && card.type !== "event") {
        pushEffects(ctx, {
          effects: additional.effects,
          selfInstanceId: frame.instanceId,
          controllerId: frame.playerId,
          bindings: frame.bindings,
          vars: frame.vars,
          abilityId: additional.abilityId,
        });
      }
      return;
    }
    case "effects": {
      // "When you play an [Attack] event" (Embiggen!, Shrink): an interrupt window before the card's own abilities
      // resolve, so a modifier can apply to every instance of damage the event deals (RRG 1.8 "Event", p. 19). It
      // is also where a cancel lands ("When you play an event, cancel its effects and discard it", Counterspell),
      // so the card's own ability frames are pushed in the *next* stage, after this window has resolved — pushing
      // them first would queue them past anything the interrupt could do (RRG 1.8 "Cancel", p. 11: "Only the
      // effects are prevented from initiating, and do not resolve").
      // A non-event reaches this stage only from a frame saved before its window moved ahead of entering play.
      setFrame(ctx, { ...frame, stage: card.type === "event" ? "abilities" : "discardEvent" });
      openBeingPlayedWindow(ctx, frame);
      return;
    }
    case "abilities": {
      setFrame(ctx, { ...frame, stage: "discardEvent" });
      // RRG 1.8 "Cancel" (p. 11): "If the effects of an event card are canceled, the card is still considered
      // played, and it is discarded." So only the ability frames are skipped — `discardEvent` still runs and still
      // announces `cardPlayed`, and the cost paid in `commitPlay` stands.
      if (frame.effectsCancelled) {
        // RRG 1.8 "Max, Maximum" (p. 28): "If a card with a maximum is canceled, the card is still counted toward the
        // maximum"; "Limit" (p. 27): a canceled effect "counts toward the limit". The ability frame that would have
        // counted it is skipped, so it is counted here.
        const cancelled = frame.triggeredAbilityId ? ctx.deps.abilities[frame.triggeredAbilityId] : undefined;
        if (frame.triggeredAbilityId && cancelled) {
          recordAbilityUse(ctx, frame.instanceId, frame.triggeredAbilityId, cancelled, frame.event, frame.playerId);
        }
        return;
      }
      // RRG "Event": an event's effects resolve while it is out of play, then it is discarded.
      // RRG 1.8 "Event" (p. 18): "If an event has more than one triggered ability on it, the player playing it chooses
      // one of those abilities to trigger". Exactly one resolves: the Action ability the play triggered, or the
      // interrupt or response that matched the timing window, which keeps the triggering event's context so a "cancel"
      // effect knows what it is cancelling. A frame that names none (a state saved before plays recorded their Action
      // ability) resolves the first printed Action ability.
      const refs = printedAbilityRefs(card);
      const only =
        frame.triggeredAbilityId ?? refs.find((ref) => ctx.deps.abilities[ref.id]?.trigger.kind === "action")?.id;
      const frames: StackFrame[] = [];
      for (const ref of refs) {
        if (ref.id !== only || !ctx.deps.abilities[ref.id]) continue;
        frames.push(
          abilityFrame(
            ctx,
            {
              instanceId: frame.instanceId,
              abilityId: ref.id,
              controllerId: frame.playerId,
              forced: true,
              fromHand: false,
            },
            frame.event,
            frame.eventFrameId,
            frame.bindings,
            frame.vars,
          ),
        );
      }
      pushFrames(ctx, frames);
      return;
    }
    case "discardEvent": {
      // Its delayed effects fire below, at its `cardPlayed` (`delayedFired`).
      setFrame(ctx, { ...frame, stage: "done", delayedFired: true });
      // An event its own ability moved on ("If this is the first card you have played this round, return this card to
      // your hand", Clobber / Impede, `gam`) is no longer being resolved, so it is not discarded (docs/phase7-wave3.md
      // §3.11). RRG 1.8 "Event" (p. 19): an event is placed in the discard pile once its effects resolve; "Ownership
      // and Control" (p. 31): "That card is an event that was played, it is placed in its owner's discard pile", not
      // the player's who played it (Rogue's Superpower Adaptation plays an event another player owns).
      const location = locateCard(ctx.state, frame.instanceId);
      if (card.type === "event" && location?.kind === "resolving") {
        // "Return that event to your hand after resolving its effects" (`EffectSpec afterResolving`,
        // docs/phase7-wave7.md §3.68): the card goes to its owner's hand instead, so it never reaches the discard pile.
        // Canceled effects never resolved, and RRG 1.8 "Cancel" (p. 11) has that event discarded.
        const ownerId = mustInstance(ctx.state, frame.instanceId).ownerId;
        if (frame.afterResolving === "hand" && !frame.effectsCancelled && ownerId) {
          emit(ctx, { type: "playedEventReturned", instanceId: frame.instanceId, playerId: ownerId });
          moveCard(ctx, frame.instanceId, { kind: "hand", playerId: ownerId });
        } else {
          moveCard(ctx, frame.instanceId, discardZoneFor(ctx.state, frame.instanceId), "top");
        }
        // In its owner's out-of-play area it is its owner's to control again (RRG 1.8 "Ownership and Control", p. 31:
        // "A player controls the cards in their own out-of-play areas"), whoever played it.
        if (ownerId && mustInstance(ctx.state, frame.instanceId).controllerId !== ownerId) {
          updateInstance(ctx, frame.instanceId, (i) => ({ ...i, controllerId: ownerId }));
        }
      }
      // The payment goes with the announcement, so "after you play" reads what paid for "that event" from the event it
      // answers (`TriggerEvent cardPlayed.payment`, docs/phase7-wave8.md §3.62).
      // So do the cards that paid, as slot `paid.cards` (`PAID_CARDS_SLOT`, docs/phase7-wave9.md §3.46 (b)): "After
      // you play Spectrum, tuck 1 card used to pay for her under her".
      const payment = paymentVarsIn(frame.vars);
      const paidCards = frame.bindings[PAID_CARDS_SLOT];
      const paidInPlayCards = frame.bindings[PAID_IN_PLAY_CARDS_SLOT];
      // The card that played this one (`PLAYED_VIA_SLOT`), so an "after you play" ability can tell how it was played
      // once the play frame is gone (`EventPattern.playedVia`, docs/phase7-wave11.md §3.9).
      const via = frame.bindings[PLAYED_VIA_SLOT]?.[0];
      // What the event itself did (`played-event-results.ts`; issues #1202, #1203), counted in the event's results.
      const damagedEnemies = frame.bindings[PLAYED_DAMAGED_ENEMIES_SLOT] ?? [];
      const threatRemovedFrom = frame.bindings[PLAYED_THREAT_REMOVED_FROM_SLOT] ?? [];
      const played: TriggerEvent = {
        kind: "cardPlayed",
        instanceId: frame.instanceId,
        playerId: frame.playerId,
        ...playedFromOf(frame),
        ...(Object.keys(payment).length > 0 ? { payment } : {}),
        ...(paidCards && paidCards.length > 0 ? { paidCards } : {}),
        ...(paidInPlayCards && paidInPlayCards.length > 0 ? { paidInPlayCards } : {}),
        ...(via !== undefined ? { via } : {}),
        ...(damagedEnemies.length > 0 ? { damagedEnemies } : {}),
        ...(threatRemovedFrom.length > 0 ? { threatRemovedFrom } : {}),
      };
      const results: Vars = {
        ...(damagedEnemies.length > 0 ? { [PLAYED_DAMAGED_ENEMIES_RESULT]: damagedEnemies.length } : {}),
        ...(threatRemovedFrom.length > 0 ? { [PLAYED_SCHEMES_RESULT]: threatRemovedFrom.length } : {}),
      };
      // RRG 1.8 "Delayed Effect" (p. 16): a delayed effect resolves "immediately after" its timing point "and before
      // responses to that point", so the ones waiting on this play are pushed above its `cardPlayed` and resolve
      // before that window opens: "…after you play an event" (`untilCardPlayed`, Physical Toll), then "after that card
      // is played" (`endOfCardPlay`, issue #1208), each list in the order its effects were made. The latter is tied to
      // this play's frame alone, so a card played inside this one (which got here first) did not fire it. A canceled
      // card is still played (RRG 1.8 "Cancel", p. 11: "the card is still considered played"), so both fire for it too.
      const delayed = [
        ...endUntilCardPlayedEffects(ctx, ctx.deps, frame.playerId, frame.instanceId),
        ...endCardPlayEffects(ctx, frame.frameId),
      ];
      if (Object.keys(results).length > 0) pushEvents(ctx, [played], null, results);
      else announce(ctx, played);
      for (const effect of [...delayed].reverse()) pushEffects(ctx, { effects: effect.effects, ...effect.scope });
      return;
    }
    case "done": {
      // "That event" bonuses (Embiggen!, Shrink) last exactly as long as this card's play.
      expireCardResolutionEffects(ctx, frame.instanceId);
      expirePaidForEffects(ctx, frame.frameId);
      // The delayed effects waiting on this play were fired at its `cardPlayed` (`discardEvent`, above). A frame saved
      // at this stage by a build that fired them here (no `delayedFired`) still has them waiting: they fire now, as they
      // did then. With the marker set, a "next card you play" effect made during this play's `cardPlayed` window is not
      // fired by it: that effect waits for the next card.
      const delayed = frame.delayedFired
        ? []
        : [
            ...endUntilCardPlayedEffects(ctx, ctx.deps, frame.playerId, frame.instanceId),
            ...endCardPlayEffects(ctx, frame.frameId),
          ];
      // One still tied to this frame has no timing point left, so it lapses.
      lapseCardPlayEffects(ctx, frame.frameId);
      popFrame(ctx);
      for (const effect of [...delayed].reverse()) pushEffects(ctx, { effects: effect.effects, ...effect.scope });
      // RRG 1.8 "Damage" (p. 14): "If a character has zero or fewer remaining hit points, it is defeated." An ally printed
      // with 0 hit points (Ant-Man 12011, Wasp 13012) gets them from counters its "When [this ally] enters play" places,
      // so the check waits until its play and those windows have resolved (docs/phase7-wave2.md §3.9, §4.9 proposed).
      if (card.type === "ally") checkDefeats(ctx);
      return;
    }
  }
}
