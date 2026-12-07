/**
 * The division of a divided basic attack is chosen as its damage is dealt, from the ATK it has then (issue #1012 §5,
 * owner decision A). Wasp's Giant form (13001c): "Damage you deal using your basic attack power (ATK) can be divided
 * among enemies as you choose"; RRG 1.8 FAQ "Wasp (#1C)" (p. 61): the targets are chosen and checked when the power is
 * used. Rapid Growth (13005), "Hero Interrupt: When you use a basic power, … +2 to that power for this use", resolves
 * in the power's `basicPowerUsing` window, after the command fixed the targets: the +2 is part of what is divided
 * (replay 9c75786e #195-197 dealt 1 + 1 from the base ATK, losing the +2).
 *
 * The command still names the targets and a division (`basicAttack.divide`), the one its player meant with the ATK
 * the power had when it was used; each target is still its own `attack` event (`makeBasicAttack`). The first share's
 * event carries the targets (`attack.divisionToChoose`), and as it applies, after its interrupt window and the power's
 * `basicPowerUsing` window before it, the ATK it deals is read as an undivided basic attack reads it
 * (`applyPlayerAttack`: ATK with every modifier active, "for this use" and "for this attack" included):
 *
 * - **the same total** as the declared shares: the player's division stands, and nobody is asked again;
 * - **another total**: the player divides it again among the same targets (a `divide` choice, each at least 1 when
 *   there is enough for each), and every share's event takes its new amount.
 *
 * Engine readings (authority step 5), no official source covering them:
 * - ATK that fell below the number of targets (an interrupt lowered it) divides with no minimum: a target given 0 is
 *   still attacked for 0, as it was chosen when the power was used (FAQ p. 61). 0 ATK is all-zero with no question.
 * - A chosen target that left play in an interrupt window keeps its share whether or not the total changed, and that
 *   damage goes nowhere: its attack ends unmade (RRG 1.8 "Consequential Damage", p. 13). The targets were fixed when
 *   the power was used (FAQ p. 61), so the damage is not moved onto the others, and a new division still offers it.
 * - A mandatory even split (Bombshell, `divideBasicPower.evenly`; ruling January 11, 2026 R4) is split evenly again
 *   among the same targets, not asked: the remainder goes to the targets that had the larger shares, in order.
 * - A share skipped because its enemy's additional cost to attack was left unpaid (#1235) is not made, and its declared
 *   damage is taken off the ATK the others settle from (`divisionToChoose.withheld`): with the ATK unchanged the others
 *   deal what was declared, and a change is divided among them alone (owner ruling #1235 (2026-12-06), A: the skipped
 *   damage is not redistributed).
 * - The total is read on the first share's frame: a "+X ATK for this attack" an interrupt gives another share's own
 *   event later still does not reach the division (each share deals its own fixed amount), as before.
 *
/**
 * Basic thwart divisions are not touched here: they are still fixed as the command is made.
 */
import { type Ctx, emit, findFrame, pushFrames, requestChoice, setFrame, updateFrame } from "../ctx.js";
import type { LastingDuration } from "../lasting.js";
import type { FrameId, InstanceId } from "../ids.js";
import type { TriggerEvent } from "../trigger-events.js";
import { activationStatTotal, characterProfile } from "../query.js";
import { statUsedInPlaceOf } from "../rules.js";
import { displayNameOf } from "../visibility.js";
import { damageGroupFrame } from "./damage-group.js";
import { endedByElimination } from "./eliminated-attack.js";
import { type Frame, pushEventsJoiningResponses } from "./frames.js";

/** The attack a division is settled for, without its `divisionToChoose`: the event as it deals its damage. */
function settled(frame: Frame<"event">, amount: number): Frame<"event"> {
  if (frame.event.kind !== "attack") return frame;
  const { divisionToChoose: _settled, ...event } = frame.event;
  return { ...frame, answer: null, event: { ...event, amount } };
}

const amountOf = (f: Frame<"event">): number => (f.event.kind === "attack" ? (f.event.amount ?? 0) : 0);
const targetOf = (f: Frame<"event">): InstanceId | null =>
  f.event.kind === "attack" ? f.event.targetInstanceId : null;

/** `total` split as evenly as possible among `targets`; the remainder to those with the larger `declared` shares. */
function evenSplit(
  targets: readonly InstanceId[],
  declared: ReadonlyMap<InstanceId, number>,
  total: number,
): Record<string, number> {
  const base = Math.floor(total / targets.length);
  const extra = total % targets.length;
  // A stable sort: ties keep the order the targets were chosen in.
  const first = [...targets].sort((a, b) => (declared.get(b) ?? 0) - (declared.get(a) ?? 0)).slice(0, extra);
  return Object.fromEntries(targets.map((id) => [id, base + (first.includes(id) ? 1 : 0)]));
}

/**
 * Settles the division of a divided basic attack at its first share's apply step (file header). True when a choice
 * was asked, or the frame was rewritten and must be run again from the stack; false when there is nothing to settle.
 */
export function settleBasicAttackDivision(ctx: Ctx, frame: Frame<"event">): boolean {
  const event = frame.event;
  if (event.kind !== "attack" || event.divisionToChoose === undefined || frame.cancelled) return false;
  // Its player was eliminated while it was underway (an interrupt to it, before this apply step): the attack ends and
  // deals nothing (RRG 1.8 "Player Elimination", p. 34; `applyPlayerAttack`), so there is nothing to divide and the
  // eliminated player is not asked.
  if (endedByElimination(frame)) return false;
  const { targets, shareFrameIds, evenly, withheld = 0 } = event.divisionToChoose;
  const attacker = event.attackerInstanceId;
  // The other shares' event frames, still on the stack beneath this one.
  const others = shareFrameIds
    .filter((id) => id !== frame.frameId)
    .map((id) => findFrame(ctx.state, id))
    .filter((f): f is Frame<"event"> => f?.kind === "event" && f.event.kind === "attack");
  const declared = new Map<InstanceId, number>(
    [frame, ...others].flatMap((f) => {
      const target = targetOf(f);
      return target === null ? [] : [[target, amountOf(f)] as const];
    }),
  );
  const declaredTotal = [...declared.values()].reduce((sum, n) => sum + n, 0);
  // ATK as an undivided basic attack would deal it now (`applyPlayerAttack`): "+X ATK for this attack" counts unless
  // another stat is used in place of ATK. A printed '—' ATK never got here (the command refuses it).
  const profile = characterProfile(ctx.state, attacker, ctx.deps);
  const atkBonus =
    statUsedInPlaceOf(ctx.state, ctx.deps, attacker, "atk") === undefined ? (frame.vars.atkBonus ?? 0) : 0;
  // Divided attack: shares settle from the final ATK (#1012 A; FFG Wasp/Befuddle ruling, rrg-1-0-to-1-4/25-wasp.md). An
  // enemy whose additional attack cost fails is skipped and its declared share is withheld, not redistributed (#1235 A).
  // The rest of the final ATK goes to the remaining enemies whichever share was skipped and whenever its cost appeared.
  // Engine reading built on owner rulings; no official source covers ATK changes combined with a skipped share.
  const atk =
    profile === undefined
      ? declaredTotal + withheld
      : (activationStatTotal(ctx.state, ctx.deps, attacker, "atk", atkBonus) ?? 0);
  const total = Math.max(0, atk - withheld);
  if (total === declaredTotal) {
    setFrame(ctx, settled(frame, event.amount ?? 0));
    return true;
  }
  // Every chosen target keeps its place in the division, one that left play included (file header).
  const chosen = targets.filter((id) => declared.has(id));
  if (total === 0 || chosen.length === 0) {
    applyShares(ctx, frame, others, {});
    return true;
  }
  if (evenly) {
    applyShares(ctx, frame, others, evenSplit(chosen, declared, total));
    return true;
  }
  if (chosen.length === 1) {
    applyShares(ctx, frame, others, { [chosen[0]!]: total });
    return true;
  }
  const eachAtLeast = total >= chosen.length ? 1 : 0;
  if (frame.answer === null) {
    const most = total - eachAtLeast * (chosen.length - 1);
    requestChoice(ctx, {
      playerId: event.playerId,
      prompt: { kind: "divide", what: "damage", amount: total, ...(eachAtLeast > 0 ? { eachAtLeast } : {}) },
      options: chosen.flatMap((id) =>
        Array.from({ length: most }, (_, n) => ({
          optionId: `${id}#${n + 1}`,
          label: displayNameOf(ctx.state, id),
          ref: { kind: "card", instanceId: id } as const,
        })),
      ),
      minSelections: total,
      maxSelections: total,
      frameId: frame.frameId,
    });
    return true;
  }
  const shares: Record<string, number> = {};
  for (const optionId of frame.answer) {
    const id = optionId.slice(0, optionId.lastIndexOf("#"));
    shares[id] = (shares[id] ?? 0) + 1;
  }
  applyShares(ctx, frame, others, shares);
  return true;
}

/**
 * A divided basic attack's share that still holds the division to settle (`divisionToChoose`) was cancelled before it
 * dealt its damage (a cost to attack its enemy, owed only once it arrived, left unpaid; #1235): the division passes to
 * the next share still to resolve, without this share's target and with its declared damage withheld, so the remaining
 * shares still settle from the final ATK and none of this share's damage reaches them (owner ruling #1235 (2026-12-06),
 * A; see `settleBasicAttackDivision`). True when it passed it on.
 */
export function passDivisionOn(ctx: Ctx, given: Frame<"event">): boolean {
  const frame = findFrame(ctx.state, given.frameId);
  if (frame?.kind !== "event") return false;
  const event = frame.event;
  if (event.kind !== "attack" || event.divisionToChoose === undefined) return false;
  const { targets, shareFrameIds, evenly, withheld = 0 } = event.divisionToChoose;
  const { divisionToChoose: _passed, ...without } = event;
  const { usingAfterWould: using, ...unannounced } = frame;
  setFrame(ctx, { ...unannounced, event: without });
  const rest = shareFrameIds.filter((id) => {
    if (id === frame.frameId) return false;
    const other = findFrame(ctx.state, id);
    return other?.kind === "event" && other.event.kind === "attack" && !other.cancelled;
  });
  const [next] = rest;
  if (next === undefined) return false;
  // The power's "when you use a basic power" announcement this share held for after its "would" tier
  // (`deferUsingAfterWould`) is the use's, not this share's: the next share opens it, so Rapid Growth is still offered.
  if (using)
    updateFrame(ctx, next, (f) => (f.kind === "event" && !f.usingAfterWould ? { ...f, usingAfterWould: using } : f));
  const divisionToChoose = {
    targets: targets.filter((id) => id !== event.targetInstanceId),
    shareFrameIds: rest,
    ...(evenly ? { evenly } : {}),
    withheld: withheld + (event.amount ?? 0),
  };
  updateFrame(ctx, next, (f) =>
    f.kind === "event" && f.event.kind === "attack" ? { ...f, event: { ...f.event, divisionToChoose } } : f,
  );
  // "For this use" and "for its next basic attack" effects timed to this share's event (`modifyBasicPower`,
  // `startNextBasicPowerEffects`) belong to the power's use, which goes on in the next share: retimed to it, so Rapid
  // Growth's +2 still reaches the remaining shares' division.
  for (const effect of [...ctx.state.lastingEffects]) {
    if (effect.duration.kind !== "endOfEvent" || effect.duration.frameId !== frame.frameId) continue;
    const duration: LastingDuration = { ...effect.duration, frameId: next };
    ctx.state = {
      ...ctx.state,
      lastingEffects: ctx.state.lastingEffects.map((e) => (e.id === effect.id ? { ...e, duration } : e)),
    };
    emit(ctx, { type: "lastingEffectRetimed", id: effect.id, duration });
  }
  return true;
}

/** Each share's event takes its amount from `shares` (0 where it names none); this frame's division is settled. */
function applyShares(
  ctx: Ctx,
  frame: Frame<"event">,
  others: readonly Frame<"event">[],
  shares: Readonly<Record<string, number>>,
): void {
  for (const other of others) {
    updateFrame(ctx, other.frameId, (f) =>
      f.kind === "event" && f.event.kind === "attack" && f.event.targetInstanceId !== null
        ? { ...f, event: { ...f.event, amount: shares[f.event.targetInstanceId] ?? 0 } }
        : f,
    );
  }
  const target = targetOf(frame);
  setFrame(ctx, settled(frame, target === null ? 0 : (shares[target] ?? 0)));
}

// Divided basic attack: one attack, damage simultaneous (RRG 1.8 FAQ "Wasp (#1C)" p. 61). After-attack triggers open
// only after the attack resolves (RRG "Attack (Player Ability Type)" p. 10, steps 7-8); generic "after you attack"
// once, "after you attack [an enemy]" once per attacked enemy (p. 10, Response p. 38; owner #1012 A). Targets fixed at
// declaration; guard removed mid-attack does not open the villain (p. 61).
//
// Each share is still its own `attack` event, resolved in the order the player gave them, each with its own "when …
// attacks" interrupt window. Its damage is held (`holdDividedShare`) and every share's is dealt together, as one
// `damageGroup`, once the last share has reached its damage (`resolveDividedShares`): each damaged enemy's damage
// interrupts, then all the damage placed, then one defeat sweep, then the damage responses. Then:
// - every earlier share's response window joins the last share's (`responsesWith`), its overkill spill with it, so one
//   window opens once all the damage, defeats and overkill have resolved: tiered forced first (p. 5), "after you
//   attack" heard once (on the first share made; `dividedFollower`, `resolve/triggers.ts`) and "after you attack [an
//   enemy]" once per attacked enemy, each reading that enemy's own results;
// - no share names its enemy as attacked as its damage is dealt: each `characterAttacked` (retaliate, "after … is
//   attacked") is held on the last share's frame (`dividedAttacked`) and pushed, in share order (the player's), once
//   the last share's damage has resolved, joining that window. Retaliate then reads each enemy as the attack leaves it:
//   one its share defeated does not retaliate (RRG 1.8 p. 10 step 7, "still in play after the attack resolves").

/** Marks the event frames of a divided basic attack's shares (`dividedAttackLeader`, `responsesWith`); see above. */
export function markDividedAttackShares(ctx: Ctx, frameIds: readonly FrameId[]): void {
  const leader = frameIds[frameIds.length - 1];
  if (frameIds.length < 2 || leader === undefined) return;
  for (const id of frameIds) {
    updateFrame(ctx, id, (f) =>
      f.kind === "event" && f.event.kind === "attack"
        ? { ...f, dividedAttackLeader: leader, ...(id !== leader ? { responsesWith: leader } : {}) }
        : f,
    );
  }
}

/**
 * Holds a share's damage and its `characterAttacked` on its last share's frame, for `resolveDividedShares`. False when
 * `frameId` is no share of a divided basic attack (or its last share has left the stack): the caller pushes them as for
 * any attack.
 */
export function holdDividedShare(
  ctx: Ctx,
  frameId: FrameId,
  damage: Extract<TriggerEvent, { kind: "dealDamage" }>,
  attacked: Extract<TriggerEvent, { kind: "characterAttacked" }>,
): boolean {
  const frame = findFrame(ctx.state, frameId);
  const leader = frame?.kind === "event" ? frame.dividedAttackLeader : undefined;
  if (leader === undefined || findFrame(ctx.state, leader)?.kind !== "event") return false;
  updateFrame(ctx, leader, (f) =>
    f.kind === "event"
      ? {
          ...f,
          dividedDamage: [...(f.dividedDamage ?? []), damage],
          dividedAttacked: [...(f.dividedAttacked ?? []), attacked],
        }
      : f,
  );
  return true;
}

/**
 * The steps of a divided basic attack after its shares' damage (the section comment above). Called at a share's
 * response step (`atResponses`), and at the last share's `done` stage and cancel path (a last share not made still
 * finishes what the earlier shares made). One step per call; true when it took one, and the frame resolves on after.
 *
 * - **An earlier share** whose damage is held waits beneath the last share, so its results are still there to be
 *   written when its damage is dealt.
 * - **The last share**, in order: deals every share's damage as one `damageGroup`; then brings the waiting shares back
 *   above it, in share order, to hand their resolved events (with their results) to its window; then names each
 *   attacked enemy (`characterAttacked`, retaliate), joining that window.
 */
export function resolveDividedShares(ctx: Ctx, frame: Frame<"event">, atResponses: boolean): boolean {
  const leader = frame.dividedAttackLeader;
  if (leader === undefined) return false;
  if (leader !== frame.frameId) {
    if (!atResponses || frame.dividedWait !== undefined || findFrame(ctx.state, leader)?.kind !== "event") return false;
    waitBeneathLastShare(ctx, frame, leader);
    return true;
  }
  const damage = frame.dividedDamage ?? [];
  if (damage.length > 0) {
    const { dividedDamage: _dealt, ...rest } = frame;
    setFrame(ctx, rest);
    // A divided basic attack damages every chosen enemy simultaneously (RRG 1.8 FAQ "Wasp (#1C)", p. 61):
    // each "Damage" step (p. 14) resolves for all shares before the next, so damage is placed on every share
    // before any defeat / When Defeated (step 7) and before after-damage/after-defeat responses (step 9).
    // Ruling June 2, 2026 (2) #1 (Squirrel Girl); Oct 12, 2026 (5) #3; Aug 3, 2026 (2) #2. One damageGroup, one defeat
    // sweep (wave 5 Q49).
    pushFrames(ctx, [damageGroupFrame(ctx, damage, null, { responsesWith: frame.frameId })]);
    return true;
  }
  if (returnWaitingShares(ctx, frame.frameId)) return true;
  const held = frame.dividedAttacked ?? [];
  if (held.length === 0) return false;
  const { dividedAttacked: _released, ...rest } = frame;
  setFrame(ctx, rest);
  pushEventsJoiningResponses(ctx, held, frame.frameId);
  return true;
}

/** Moves an earlier share (on top) beneath its last share, after the shares already waiting there. */
function waitBeneathLastShare(ctx: Ctx, frame: Frame<"event">, leader: FrameId): void {
  const rest = ctx.state.stack.filter((other) => other.frameId !== frame.frameId);
  let at = rest.findIndex((other) => other.frameId === leader) + 1;
  while (at < rest.length) {
    const below = rest[at];
    if (below?.kind !== "event" || below.dividedAttackLeader !== leader || below.dividedWait !== "waiting") break;
    at++;
  }
  const waiting: Frame<"event"> = { ...frame, dividedWait: "waiting" };
  ctx.state = { ...ctx.state, stack: [...rest.slice(0, at), waiting, ...rest.slice(at)] };
}

/** Puts the shares waiting beneath `leader` back above it, in the order they wait (share order). */
function returnWaitingShares(ctx: Ctx, leader: FrameId): boolean {
  const waiting = ctx.state.stack.filter(
    (f): f is Frame<"event"> => f.kind === "event" && f.dividedAttackLeader === leader && f.dividedWait === "waiting",
  );
  if (waiting.length === 0) return false;
  const ids = new Set(waiting.map((f) => f.frameId));
  const rest = ctx.state.stack.filter((f) => !ids.has(f.frameId));
  const at = rest.findIndex((f) => f.frameId === leader);
  const returned = waiting.map((f): Frame<"event"> => ({ ...f, dividedWait: "returned" }));
  ctx.state = { ...ctx.state, stack: [...rest.slice(0, at), ...returned, ...rest.slice(at)] };
  return true;
}

/**
 * A share of a divided basic attack that was not made (its enemy left play first, or it was cancelled). When it was
 * the share "after you attack" is heard on (no `dividedFollower`), the next share still to resolve takes that place,
 * so the attack the other shares made still answers it once (owner #1012 A); this share is marked as a follower. True
 * when it passed it on.
 */
export function passFirstShareOn(ctx: Ctx, frame: Frame<"event">): boolean {
  const leader = frame.dividedAttackLeader;
  if (leader === undefined || frame.event.kind !== "attack" || frame.event.dividedFollower === true) return false;
  const next = ctx.state.stack.find(
    (f): f is Frame<"event"> =>
      f.frameId !== frame.frameId &&
      f.kind === "event" &&
      f.dividedAttackLeader === leader &&
      f.event.kind === "attack" &&
      f.event.dividedFollower === true,
  );
  if (next === undefined || next.event.kind !== "attack") return false;
  const { dividedFollower: _first, ...event } = next.event;
  setFrame(ctx, { ...next, event });
  // This share is passed over from here on, so it is never passed on twice.
  updateFrame(ctx, frame.frameId, (f) =>
    f.kind === "event" && f.event.kind === "attack" ? { ...f, event: { ...f.event, dividedFollower: true } } : f,
  );
  return true;
}
