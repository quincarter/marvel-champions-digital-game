/**
 * "Deal 3 damage to your identity. If you would be defeated this way, you may discard your hand and exhaust your
 * identity instead." (Invisible Suckerpunch, community pack `ff-super-skrull-dh`; #1221): the replacement a damage
 * effect carries for the defeat its own damage causes (`EffectSpec dealDamage.ifWouldDefeat`, `DamageDefeatReplacement`
 * in `spec.ts`).
 *
 * RRG 1.8 "Damage" p.14 steps 5-6: damage is placed, then "would be defeated" replacements; "Replacement Effect" p.37 /
 * "Interrupt" p.25: once replaced, no further interrupts to that defeat. Left at 1 hit point: engine reading pending
 * owner decision (no official source).
 *
 * The damage hands the offer to the defeat it causes (`TriggerEvent characterDefeated.ifWouldDefeat`), and the offer
 * belongs to that defeat's "would be defeated" interrupts (RRG 1.8 "'Would'", p. 48), alongside every other one
 * (Captain America's Helmet …):
 *
 * - With no other "would be defeated" interrupt answering, it is offered as the defeat's interrupts begin
 *   (`offerDefeatReplacementFirst`), before the window for its other interrupts.
 * - Otherwise the window's "would" tier offers it (`windowDefeatReplacement`). Without the "may" it acts as a forced
 *   interrupt: it resolves before the optional ones, and when other forced ones answer too, the first player orders
 *   them (RRG 1.8 "Simultaneous Resolution", p. 39) with one binary choice: this replacement first, or the other forced
 *   ones first (in their own order) and this one after them, before the optional ones. With the "may" it is offered to
 *   the defeated character's controller once the optional "would" interrupts have been offered: one that replaced the
 *   defeat closes the window and it is never offered; passing on them, the player may still take it. Every outcome of
 *   one shared window is reachable, though the two are not on one prompt.
 *
 * Taken, the defeat is replaced (`replaceTriggeringEvent`): the character's remaining hit points are set to 1, then the
 * replacement's effects resolve as the damage effect's own (its card, its controller, its bindings).
 */

import type { FrameId } from "../ids.js";
import { type Ctx, findFrame, setFrame } from "../ctx.js";
import { cardsInPlay, controllerOf } from "../select.js";
import { defeatHeldOff } from "../rules.js";
import { atZero } from "./defeat.js";
import type { EffectSpec } from "../spec.js";
import type { TriggerCandidate } from "../stack.js";
import type { DamageDefeatOffer } from "../trigger-events.js";
import { simultaneousOrderer } from "../villain/authority.js";
import { type Frame, pushEffects } from "./frames.js";
import { hasWouldCandidates } from "./window.js";

/** The option labels of the replacement's choices. */
export const DEFEAT_REPLACEMENT_LABELS = {
  replace: "Replace the defeat",
  decline: "Decline",
  first: "Resolve this replacement first",
  later: "Resolve the other forced interrupts first",
} as const;

/** The defeat event frame `frameId` and its offer, while the offer is still to be made (not offered, not cancelled). */
function pendingOffer(
  ctx: Ctx,
  frameId: FrameId | null,
): { readonly frame: Frame<"event">; readonly offer: DamageDefeatOffer } | null {
  const frame = frameId === null ? undefined : findFrame(ctx.state, frameId);
  if (frame?.kind !== "event" || frame.cancelled || frame.defeatReplacement === "offered") return null;
  if (frame.event.kind !== "characterDefeated" || !frame.event.ifWouldDefeat) return null;
  // An earlier interrupt that healed the character without replacing the defeat leaves no defeat to replace: the
  // defeat itself will not happen (`beginOneDefeat` reads the same dial and "considered at least 1 hit point").
  const id = frame.event.instanceId;
  if (!cardsInPlay(ctx.state).includes(id) || !atZero(ctx, id) || defeatHeldOff(ctx.state, ctx.deps, id)) return null;
  return { frame, offer: frame.event.ifWouldDefeat };
}

/**
 * At a defeat's interrupts: offers its replacement now when no other "would" interrupt answers the defeat, so it has
 * no window to share (or the defeat is one of several resolved together, whose shared window is not its own). Returns
 * true when it pushed the offer.
 */
export function offerDefeatReplacementFirst(ctx: Ctx, frame: Frame<"event">): boolean {
  const pending = pendingOffer(ctx, frame.frameId);
  if (!pending) return false;
  if (!frame.group && hasWouldCandidates(ctx, frame.event)) return false;
  push(ctx, pending.frame, pending.offer, pending.offer.optional ? "ask" : "replace");
  return true;
}

/**
 * In an interrupt window's "would" tier (`resolve/window.ts`): `forcedTier` as its forced interrupts are about to be
 * gathered, `optionalTier` as its optional ones are, `end` once they have all been offered. `otherForced` is the forced
 * "would" interrupts the window would gather. Returns true when it pushed something above the window.
 */
export function windowDefeatReplacement(
  ctx: Ctx,
  window: Frame<"window">,
  point: "forcedTier" | "optionalTier" | "end",
  otherForced: () => readonly TriggerCandidate[],
): boolean {
  if (window.timing !== "interrupt") return false;
  const pending = pendingOffer(ctx, window.eventFrameId);
  if (!pending) return false;
  const { frame, offer } = pending;
  if (offer.optional) {
    if (point !== "end") return false;
    push(ctx, frame, offer, "ask");
    return true;
  }
  if (point === "forcedTier") {
    // Put after the other forced interrupts: it resolves as the optional tier begins.
    if (frame.defeatReplacement === "deferred") return false;
    push(ctx, frame, offer, otherForced().length > 0 ? "order" : "replace");
    return true;
  }
  push(ctx, frame, offer, "replace");
  return true;
}

/**
 * Pushes the replacement above the defeat: `replace` resolves it, `ask` lets the defeated character's controller take
 * it or not (the printed "may"), `order` asks the first player whether it goes before the other forced interrupts
 * (put after them, it is `deferred` and resolves as the optional tier begins).
 */
function push(ctx: Ctx, frame: Frame<"event">, offer: DamageDefeatOffer, how: "replace" | "ask" | "order"): void {
  setFrame(ctx, { ...frame, defeatReplacement: how === "order" ? "deferred" : "offered" });
  const replace: EffectSpec = {
    kind: "replaceTriggeringEvent",
    with: [
      { kind: "setRemainingHitPoints", target: { kind: "eventTarget" }, amount: { kind: "const", value: 1 } },
      ...offer.effects,
    ],
  };
  const defeated = frame.event.kind === "characterDefeated" ? frame.event.instanceId : null;
  // The "may" is the defeated character's controller's; for a character no player controls, the effect's controller,
  // and failing that the first player.
  const chooser =
    how === "order"
      ? simultaneousOrderer(ctx.state)
      : ((defeated && controllerOf(ctx.state, defeated)) ?? offer.controllerId ?? simultaneousOrderer(ctx.state));
  const effects: readonly EffectSpec[] =
    how === "replace"
      ? [replace]
      : [
          {
            kind: "chooseOne",
            chooser: { kind: "id", playerId: chooser },
            options:
              how === "ask"
                ? [
                    { label: DEFEAT_REPLACEMENT_LABELS.replace, effects: [replace] },
                    { label: DEFEAT_REPLACEMENT_LABELS.decline, effects: [] },
                  ]
                : [
                    { label: DEFEAT_REPLACEMENT_LABELS.first, effects: [replace] },
                    { label: DEFEAT_REPLACEMENT_LABELS.later, effects: [] },
                  ],
          },
        ];
  pushEffects(ctx, {
    effects,
    selfInstanceId: offer.selfInstanceId,
    controllerId: offer.controllerId,
    ...(offer.abilityId !== undefined ? { abilityId: offer.abilityId } : {}),
    event: frame.event,
    eventFrameId: frame.frameId,
    bindings: offer.bindings,
    vars: offer.vars,
  });
}
