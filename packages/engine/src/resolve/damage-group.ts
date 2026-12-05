/**
 * Simultaneous damage (RRG 1.8 "Indirect Damage", p. 24: "All indirect damage from a single source is first assigned
 * and then resolved simultaneously"). A `damageGroup` frame runs three stages over its members:
 *
 * 1. each member's interrupt window, as a real `dealDamage` event frame, so "prevent N of that damage" and "cannot take
 *    damage" work on each instance (ruling, Aug 3, 2026 (2) answer 1: a reduction applies to indirect damage assigned
 *    to that character);
 * 2. every member's damage, then one defeat sweep, so no instance is resolved before another is dealt;
 * 3. each member's response window, with its results, so every response sees every instance already dealt.
 */

import { type Ctx, emit, findFrame, popFrame, pushFrames, setFrame } from "../ctx.js";
import { characterProfile, getInstance, villainOf } from "../query.js";
import { cardsInPlay, sourcePlayerOf } from "../select.js";
import type { ReportTarget, StackFrame, Vars } from "../stack.js";
import type { FrameId } from "../ids.js";
import { EXCESS_AS_DEALT_RESULT, type TriggerEvent } from "../trigger-events.js";
import { checkDefeats } from "./defeat.js";
import {
  applyDamage,
  asDamaged,
  damageDefeatHint,
  attachmentsOf,
  reportVillainStageFall,
  excessAsDealtOf,
  excessDamageOf,
  piercedBeforeInterrupts,
  stampAttackTarget,
  withUsedStat,
} from "./event.js";
import { base, type Frame } from "./frames.js";
import { endedAttackDamageGroup, endedByElimination } from "./eliminated-attack.js";
import { announceStatusDiscarded } from "./status-discarded.js";

type DamageEvent = Extract<TriggerEvent, { kind: "dealDamage" }>;

/** A member whose damage was dealt: neither cancelled by an interrupt nor aimed at a card that had left play. */
const wasDealt = (member: Frame<"damageGroup">["members"][number]): boolean =>
  !member.cancelled && member.notDealt !== true;

export const damageGroupFrame = (
  ctx: Ctx,
  events: readonly DamageEvent[],
  reportTo: ReportTarget | null,
  /** A divided basic attack's shares (`Frame<"damageGroup">.attackShares`, `.responsesWith`). */
  shares?: { readonly responsesWith: FrameId },
): StackFrame => ({
  ...base(ctx),
  kind: "damageGroup",
  members: events.map((event) => ({ event, cancelled: false, vars: {} })),
  stage: "interrupts",
  cursor: 0,
  reportTo,
  ...(shares ? { attackShares: true as const, responsesWith: shares.responsesWith } : {}),
});

export function executeDamageGroupFrame(ctx: Ctx, frame: Frame<"damageGroup">): void {
  // An enemy attack's shares, the attack ended by a player's elimination before they were dealt (RRG 1.8 p. 34).
  if (endedAttackDamageGroup(ctx, frame)) {
    emitGroupResolved(ctx, frame.frameId, frame.members, true);
    return;
  }
  // A divided basic attack's shares, the attack ended by its player's elimination (RRG 1.8 "Player Elimination",
  // p. 34) while their damage interrupts resolved: the damage is simultaneous (FAQ "Wasp (#1C)", p. 61), so none of
  // it has been placed yet, and none is. The attack's last share ends it (`endEliminatedAttack`): no retaliate, no
  // "after … attacks". Once placed (`responses`, `done`), the group finishes as usual.
  if (endedDividedAttackGroup(ctx, frame)) return;
  switch (frame.stage) {
    case "interrupts": {
      const member = frame.members[frame.cursor];
      if (!member) {
        setFrame(ctx, { ...frame, stage: "apply", cursor: 0 });
        return;
      }
      setFrame(ctx, { ...frame, cursor: frame.cursor + 1 });
      pushFrames(ctx, [
        {
          ...base(ctx),
          kind: "event",
          event: member.event,
          stage: "interrupts",
          cancelled: false,
          vars: {},
          slots: {},
          reportTo: null,
          endEffects: [],
          group: { frameId: frame.frameId, index: frame.cursor },
        },
      ]);
      return;
    }
    case "apply": {
      const members: Frame<"damageGroup">["members"][number][] = [];
      for (const member of frame.members) {
        if (member.cancelled) {
          // Its tough cards were pierced before the interrupt that cancelled it (`pierceBeforeInterrupts`).
          announceStatusDiscarded(ctx, piercedBeforeInterrupts(member.event));
          members.push(member);
          continue;
        }
        const target = member.event.targetInstanceId;
        const before = getInstance(ctx.state, target)?.damage ?? 0;
        const maxHp = characterProfile(ctx.state, target, ctx.deps)?.maxHp;
        const inPlay = cardsInPlay(ctx.state).includes(target);
        // Its response window (stage three) reads the member's event: the target as it took the damage.
        const event = asDamaged(ctx, withUsedStat(ctx.state, member.event));
        stampAttackTarget(ctx, event);
        // Aimed at a card that has left play (an earlier member's interrupt discarded it): not dealt, so it did not
        // happen, as a single `dealDamage` that finds its target gone (`applyDamage`, `applyEvent`).
        if (applyDamage(ctx, event, frame.frameId, false) === false) {
          members.push({ ...member, event, notDealt: true, vars: {} });
          continue;
        }
        const vars: Record<string, number> = {};
        const taken = (getInstance(ctx.state, target)?.damage ?? before) - before;
        if (taken > 0) vars.amount = taken;
        // The same excess `applyDamage` measures: taken beyond remaining hit points, plus Follow Through's bonus
        // (RRG 1.8 "Overkill", p. 31).
        const excessDealt = excessDamageOf(ctx, member.event, before, taken, maxHp);
        if (excessDealt > 0) vars.excessDealt = excessDealt;
        // …and the excess of the amount dealt, whatever kept the target from taking it (`excessAsDealtOf`).
        const excessAsDealt = inPlay ? excessAsDealtOf(ctx, member.event, before, maxHp) : 0;
        if (excessAsDealt > 0) vars[EXCESS_AS_DEALT_RESULT] = excessAsDealt;
        members.push({ ...member, event, vars: vars as Vars });
      }
      setFrame(ctx, { ...frame, members, stage: "responses" });
      emitGroupResolved(ctx, frame.frameId, members, false);
      // A divided basic attack's shares: one defeat sweep, each share's damage defeating, spilling and reporting as an
      // attack's damage does (`damageDefeatHint`; wave 5 Q49).
      if (frame.attackShares) {
        const dealt = members.filter(wasDealt);
        const villainsBefore = dealt.map((member) => villainOf(ctx.state, member.event.targetInstanceId));
        const attachedBefore = dealt.map((member) => attachmentsOf(ctx, member.event.targetInstanceId));
        checkDefeats(
          ctx,
          dealt.map((member) => damageDefeatHint(ctx, member.event, undefined, member.vars.excessDealt ?? 0)),
        );
        dealt.forEach((member, i) =>
          reportVillainStageFall(ctx, member.event, undefined, villainsBefore[i], attachedBefore[i]),
        );
        return;
      }
      // What dealt each member's damage, so a defeat knows its source and whether it was an attack's (an enemy attack
      // that deals indirect damage, docs/phase7-wave3.md §3.16 and §3.45).
      // Each member's excess rides onto its defeat, for "if this minion was defeated with excess damage" (§4.1 Q68).
      checkDefeats(
        ctx,
        members.filter(wasDealt).map((member) => {
          const source = member.event.sourceInstanceId;
          const excessDamage = member.vars?.excessDealt ?? 0;
          return {
            targetId: member.event.targetInstanceId,
            parentFrameId: member.event.parentFrameId ?? null,
            overkill: undefined,
            defeatedByPlayerId: sourcePlayerOf(ctx.state, member.event),
            sourceInstanceId: source,
            fromAttack: member.event.fromAttack,
            ...(excessDamage > 0 ? { excessDamage } : {}),
            ...(member.event.consequential === true ? { consequential: true } : {}),
            // "If you would be defeated this way, … instead" (#1221): each member's own, offered in the shared window.
            ...(member.event.ifWouldDefeat ? { ifWouldDefeat: member.event.ifWouldDefeat } : {}),
          };
        }),
      );
      return;
    }
    case "responses": {
      setFrame(ctx, { ...frame, stage: "done" });
      pushFrames(
        ctx,
        frame.members.filter(wasDealt).map((member): StackFrame => ({
          ...base(ctx),
          kind: "event",
          event: member.event,
          stage: "responses",
          cancelled: false,
          vars: member.vars,
          // `<bind>.damaged`: this member's character, when it took at least 1 of its damage (`applyDamage`).
          slots: (member.vars.amount ?? 0) > 0 ? { damaged: [member.event.targetInstanceId] } : {},
          reportTo: frame.reportTo,
          endEffects: [],
          ...(frame.responsesWith !== undefined ? { responsesWith: frame.responsesWith } : {}),
        })),
      );
      return;
    }
    case "done":
      popFrame(ctx);
      return;
  }
}

/** Takes off the undealt damage group of a divided basic attack its player's elimination ended (see the call). */
function endedDividedAttackGroup(ctx: Ctx, frame: Frame<"damageGroup">): boolean {
  if (frame.attackShares !== true || frame.responsesWith === undefined) return false;
  if (frame.stage !== "interrupts" && frame.stage !== "apply") return false;
  const leader = findFrame(ctx.state, frame.responsesWith);
  if (leader?.kind !== "event" || !endedByElimination(leader)) return false;
  // Logged as the attack's end (`playerAttackEnded`) by its last share, as an enemy attack's undealt shares are.
  emitGroupResolved(ctx, frame.frameId, frame.members, true);
  popFrame(ctx);
  return true;
}

/**
 * `damageGroupResolved`: what each member placed, in member order (`vars.amount`, measured as `apply` placed it), so a
 * reader need not match `damageDealt` lines to members by target. `aborted`: taken off before anything was placed.
 */
function emitGroupResolved(
  ctx: Ctx,
  frameId: FrameId,
  members: Frame<"damageGroup">["members"],
  aborted: boolean,
): void {
  emit(ctx, {
    type: "damageGroupResolved",
    frameId,
    members: members.map((member) => ({
      targetInstanceId: member.event.targetInstanceId,
      taken: aborted || member.cancelled ? 0 : (member.vars.amount ?? 0),
      cancelled: member.cancelled,
    })),
    ...(aborted ? { aborted: true as const } : {}),
  });
}
