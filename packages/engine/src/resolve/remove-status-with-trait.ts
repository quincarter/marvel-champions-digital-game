/**
 * `EffectSpec removeStatusWithTrait`: "Discard a Debuff from X" (#1827 §5.5). What each target holds with the trait is
 * read as the effect resolves (`traitStatusesOn`: status cards, then a pack's own statuses), and the effect is
 * replaced, in the frame's own list, by the plain removals it comes to, so each is logged, announced and counted
 * (`bind`) as any `removeStatus` or `removeCounters` is. A target holding several kinds gets a `chooseOne` of them
 * instead.
 */
import { type Ctx, setFrame } from "../ctx.js";
import { type EffectContext, resolveRef, traitStatusesOn, type TraitStatus } from "../select.js";
import type { EffectSpec, StatusName, TargetRef } from "../spec.js";
import { addFrameVars, type Frame } from "./frames.js";

const STATUS_LABELS: Readonly<Record<StatusName, string>> = {
  confused: "Confused",
  stunned: "Stunned",
  tough: "Tough",
  weakened: "Weakened",
  empowered: "Empowered",
};

/** What a choice among statuses calls this one. */
const labelOf = (held: TraitStatus): string => (held.kind === "counter" ? held.name : STATUS_LABELS[held.status]);

export function executeRemoveStatusWithTrait(
  ctx: Ctx,
  frame: Frame<"effects">,
  effect: Extract<EffectSpec, { kind: "removeStatusWithTrait" }>,
  context: EffectContext,
): void {
  const bound = effect.bind ? { bind: effect.bind } : {};
  // Every card of that status with `each`, else one of them: a steady character's second stunned card stays.
  const removal = (held: TraitStatus, target: TargetRef): EffectSpec =>
    held.kind === "status"
      ? { kind: "removeStatus", target, status: held.status, ...(effect.each ? {} : { count: 1 }), ...bound }
      : {
          kind: "removeCounters",
          target,
          counterType: held.counterType,
          amount: { kind: "const", value: effect.each ? held.cards : 1 },
          ...bound,
        };
  const bindings = { ...frame.bindings };
  const steps = [...new Set(resolveRef(ctx.state, effect.target, context))].flatMap((id): EffectSpec[] => {
    const held = traitStatusesOn(ctx.state, context, id, effect.trait);
    if (held.length === 0) return [];
    // The card itself, whatever the ref would name once an earlier removal resolved.
    const slot = `_statusWithTrait.${frame.frameId}.${frame.cursor}.${id}`;
    bindings[slot] = [id];
    const removals = held.map((status) => removal(status, { kind: "slot", slot }));
    if (effect.each || held.length === 1) return removals;
    return [
      {
        kind: "chooseOne",
        chooser: effect.chooser ?? { kind: "controller" },
        // Each option shows the character, since one question follows another when several hold several kinds.
        options: held.map((status) => ({
          label: labelOf(status),
          effects: [removal(status, { kind: "slot", slot })],
          shows: { kind: "ref", ref: { kind: "slot", slot } },
        })),
      },
    ];
  });
  setFrame(ctx, {
    ...frame,
    bindings,
    effects: [...frame.effects.slice(0, frame.cursor), ...steps, ...frame.effects.slice(frame.cursor + 1)],
  });
  // "If you discarded none this way" reads 0 rather than nothing.
  if (effect.bind) addFrameVars(ctx, frame.frameId, { [`${effect.bind}.amount`]: 0 });
}
