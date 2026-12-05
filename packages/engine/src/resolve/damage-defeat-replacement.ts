/**
 * "Deal 3 damage to your identity. If you would be defeated this way, you may discard your hand and exhaust your
 * identity instead." (Invisible Suckerpunch, community pack `ff-super-skrull-dh`; #1221): the replacement a damage
 * effect carries for the defeat its own damage causes (`EffectSpec dealDamage.ifWouldDefeat`, `DamageDefeatReplacement`
 * in `spec.ts`).
 *
 * RRG 1.8 "Damage" p.14 steps 5-6: damage is placed, then "would be defeated" replacements; "Replacement Effect" p.37 /
 * "Interrupt" p.25: once replaced, no further interrupts to that defeat. Left at 1 hit point: the owner's
 * decision (#1221, 2026-12-05, 1B; no official source), as every official survival replacement ends. One shared
 * window with the other "would be defeated" interrupts, forced ones first (#1221 2A, RRG 1.8 p. 5 chart).
 *
 * The damage hands the offer to the defeat it causes (`TriggerEvent characterDefeated.ifWouldDefeat`), and the engine
 * answers that defeat with an ability of its own, as it does for the keywords it owns (`keyword-abilities.ts`): a
 * "would be defeated" interrupt candidate (`defeatReplacementCandidates`, gathered by `gatherCandidates`), so it sits
 * in the defeat's interrupt window beside every other one (Captain America's Helmet …), a shared window of characters
 * defeated together included. The window does the rest: forced before optional, the first player orders forced ones
 * among themselves (RRG 1.8 "Simultaneous Resolution", p. 39), optional ones are offered on one prompt to their
 * controllers, and one that replaces the defeat closes the window.
 *
 * - Without the "may" it is a forced interrupt; with it, an optional one offered to the defeated character's
 *   controller (for a character no player controls, the damage effect's controller, failing that the first player).
 * - It is offered only while the character is still at zero remaining hit points and nothing holds its defeat off: an
 *   earlier interrupt that healed it without replacing the defeat leaves nothing to replace.
 * - Taken (`resolveDefeatReplacement`), the defeat is replaced: the character's remaining hit points are set to 1, then
 *   the replacement's effects resolve as the damage effect's own (its card, its controller, its bindings).
 */

import { abilityId } from "@mc/content";
import type { AbilityDefinition, EngineDeps } from "../abilities.js";
import { type Ctx, updateFrame } from "../ctx.js";
import { characterProfile, getInstance } from "../query.js";
import { defeatHeldOff } from "../rules.js";
import { cardsInPlay, controllerOf } from "../select.js";
import type { TriggerCandidate } from "../stack.js";
import type { GameState } from "../state.js";
import type { TriggerEvent } from "../trigger-events.js";
import { simultaneousOrderer } from "../villain/authority.js";
import { type Frame, pushEffects } from "./frames.js";

/** The engine's own ability that offers a damage's defeat replacement. No card ability id has an `engine:` head. */
export const DEFEAT_REPLACEMENT_ABILITY_ID = abilityId("engine:defeat-replacement");

/**
 * Its definition, read where a window or `resolveAbility` needs one (`defeatReplacementDefinitionOf`): a "would be
 * defeated" interrupt whose one effect reads the offer off the defeat it answers. Whether it is forced comes from the
 * offer, on the candidate.
 */
export const DEFEAT_REPLACEMENT_DEFINITION: AbilityDefinition = {
  // `forced` here is never read: the candidate's own `forced` (from the offer's "may") is the one the window uses.
  trigger: { kind: "interrupt", forced: false, would: true, on: { on: "characterDefeated" } },
  effects: [{ kind: "resolveDefeatReplacement" }],
};

/** The definition of an engine-owned ability this module answers for, by id. */
export const defeatReplacementDefinitionOf = (id: string): AbilityDefinition | undefined =>
  id === DEFEAT_REPLACEMENT_ABILITY_ID ? DEFEAT_REPLACEMENT_DEFINITION : undefined;

/** A defeat carrying its damage's replacement, while the character is still at zero and can be defeated. */
function standingOffer(state: GameState, deps: EngineDeps, event: TriggerEvent) {
  if (event.kind !== "characterDefeated" || !event.ifWouldDefeat) return null;
  const id = event.instanceId;
  const instance = getInstance(state, id);
  const profile = characterProfile(state, id, deps);
  if (!instance || !profile || !cardsInPlay(state).includes(id)) return null;
  // The same dial and floor the defeat itself reads (`checkDefeats`, `beginOneDefeat`).
  if (instance.damage < profile.maxHp || defeatHeldOff(state, deps, id)) return null;
  return event.ifWouldDefeat;
}

/** Whether a defeat carries a replacement that could be offered now (`hasWouldCandidates`' cheap gate). */
export const carriesDefeatReplacement = (event: TriggerEvent): boolean =>
  event.kind === "characterDefeated" && event.ifWouldDefeat !== undefined;

/**
 * The engine's candidate for a defeat's replacement in an interrupt window (`gatherCandidates`): forced without the
 * "may", optional with it. Its card is the damage effect's (the defeated character when it had none).
 */
export function defeatReplacementCandidates(
  state: GameState,
  deps: EngineDeps,
  event: TriggerEvent,
  timing: "interrupt" | "response",
  forced: boolean,
): readonly TriggerCandidate[] {
  if (timing !== "interrupt" || event.kind !== "characterDefeated") return [];
  const offer = standingOffer(state, deps, event);
  if (!offer || (offer.optional !== true) !== forced) return [];
  const controllerId = controllerOf(state, event.instanceId) ?? offer.controllerId ?? simultaneousOrderer(state);
  return [
    {
      instanceId: offer.selfInstanceId ?? event.instanceId,
      abilityId: DEFEAT_REPLACEMENT_ABILITY_ID,
      controllerId,
      forced,
      fromHand: false,
    },
  ];
}

/** `stillOffered` for this candidate: the offer still stands (`standingOffer`). */
export const defeatReplacementStillOffered = (state: GameState, deps: EngineDeps, event: TriggerEvent): boolean =>
  standingOffer(state, deps, event) !== null;

/**
 * `EffectSpec resolveDefeatReplacement`, the engine ability's one effect: replaces the defeat it answers (as
 * `replaceTriggeringEvent` does), leaving the character at 1 hit point, then resolves the replacement's effects as the
 * damage effect's own.
 */
export function resolveDefeatReplacement(ctx: Ctx, frame: Frame<"effects">): void {
  const event = frame.event;
  if (!frame.eventFrameId || event?.kind !== "characterDefeated") return;
  // A backstop to the window's own check (`executeWindowFrame`'s queue): an earlier interrupt healed the character or
  // held its defeat off, so it would no longer be defeated and nothing is replaced (RRG 1.8 "Interrupt", p. 25).
  const offer = standingOffer(ctx.state, ctx.deps, event);
  if (!offer) return;
  updateFrame(ctx, frame.eventFrameId, (target) => (target.kind === "event" ? { ...target, cancelled: true } : target));
  pushEffects(ctx, {
    effects: [
      { kind: "setRemainingHitPoints", target: { kind: "eventTarget" }, amount: { kind: "const", value: 1 } },
      ...offer.effects,
    ],
    selfInstanceId: offer.selfInstanceId,
    controllerId: offer.controllerId,
    ...(offer.abilityId !== undefined ? { abilityId: offer.abilityId } : {}),
    event,
    eventFrameId: null,
    bindings: offer.bindings,
    vars: offer.vars,
    replacesEvent: event,
  });
}
