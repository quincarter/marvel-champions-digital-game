/**
 * What waits for the end of a reveal: every response window, and toughness, triggered while an encounter card is
 * being revealed.
 *
 * RRG 1.8 "Reveal" (p. 38): "Responses (both forced and non-forced) to any step of the revealing of an encounter card
 * are not resolved until after all steps of the reveal process have been completed." The owner's decision of
 * 2026-10-16 (rules audit finding 18) reads it as written: the responses to anything that happens while the reveal
 * resolves wait, whatever the occurrence (threat placed by incite or a When Revealed, a card entering play, damage,
 * status cards, cards drawn or discarded). This replaces the narrower holds of the owner's answers 32B and 35B
 * (2026-10-12), which held only the responses to the revealed card entering play.
 *
 * How. `pushWindow` hands every response window it is asked to open to the reveal in progress (`holdingReveal`)
 * instead of pushing it: the window's conditions are appended to `Frame<"reveal">.heldResponses`, and the reveal opens
 * them all in one window at its end, with "after this card is revealed" (`announceRevealFinished`, answer 39A's first
 * window; forced responses resolve first there, RRG 1.8 "Simultaneous Timing Priority", p. 5). Interrupts are never
 * held: they resolve as their occurrence would (RRG 1.8 "Interrupt", p. 25). Lasting "each time …" effects are not
 * Response abilities and resolve where they always did.
 *
 * Toughness is a forced response too (RRG 1.8 "Toughness", p. 45: "Forced Response: After this character enters play,
 * give it a tough status card"), so a character entering play while a reveal resolves gets its tough status card
 * once the reveal's steps are done (`Frame<"reveal">.heldToughness`). This supersedes the owner's answer 33A
 * (2026-10-12), which kept the tough card as the minion entered play, under the order of rules authority of CLAUDE.md
 * (the latest RRG first). A card put into play with no reveal in progress is unchanged (answer 38A).
 *
 * Retaliate is one as well (RRG 1.8 "Retaliate X", p. 38): a character attacked while a card is being revealed
 * (Gang-Up, 01189) retaliates once the reveal's steps are done (`Frame<"reveal">.heldRetaliate`), and only if it and its
 * attacker are still in play then (owner decision 2027-01-01, issue #1827). How much is read as it resolves
 * (`heldRetaliateNow`).
 *
 * Held toughness, held retaliate and a revealed minion's quickstrike and teamwork are forced responses of one moment, so
 * the first player orders them (RRG 1.8 "Forced", p. 20; "First Player", p. 19; "Simultaneous Resolution", p. 40) where
 * the order can matter: the reveal frame's `keywords` stage (`stepRevealKeywords` in `reveal.ts`; `orderMatters` in
 * `reveal-forced-order.ts`). A reveal inside another's step hands both outward as it finishes (`handHeldOutward`).
 */

import { type Ctx, emit, updateFrame } from "../ctx.js";
import type { InstanceId } from "../ids.js";
import { enteredPlaySince } from "../entered-since.js";
import { keywordTotal, losesKeyword } from "../keywords.js";
import { cardsInPlay, lastingReaches } from "../select.js";
import { currentActivationFrameId, type HeldRetaliate, type StackFrame } from "../stack.js";
import type { GameState } from "../state.js";
import type { TriggerEvent } from "../trigger-events.js";
import type { Frame } from "./frames.js";

/**
 * The stages during which a reveal is "resolving" in the sense of RRG 1.8 p. 38: from its first step (the card turned
 * faceup, `enterPlay` onward) to its last (`finish`, step 4). Not `faceup`, a reveal pushed but not begun, so a frame
 * resolving above one that has yet to start is not held; and not `keywords`, `responses` or `done`, where every step
 * is complete: quickstrike, teamwork and the responses to the reveal are resolving then, and the responses they cause
 * in turn are not responses to a step of the reveal.
 */
const HOLDING: ReadonlySet<Frame<"reveal">["stage"]> = new Set<Frame<"reveal">["stage"]>([
  "enterPlay",
  "attachInstruction",
  "cannotAttach",
  "uniqueCheck",
  "quickstrike",
  "whenRevealed",
  "settleAttach",
  "surge",
  "finish",
]);

/**
 * The reveal whose end the responses now triggered wait for: the innermost reveal still in one of its steps
 * (`HOLDING`), or undefined when no reveal is. A reveal inside another's step (a When Revealed that reveals another
 * card) is part of that step, so once the inner reveal's own steps are done what it causes waits for the outer one.
 */
export function holdingReveal(state: GameState): Frame<"reveal"> | undefined {
  return state.stack.find((f): f is Frame<"reveal"> => f.kind === "reveal" && HOLDING.has(f.stage));
}

/**
 * Hands the response window of `events` (the conditions of one occurrence, in the order a shared window lists them) to
 * the reveal in progress. False, with nothing done, when no reveal is in progress.
 */
export function holdResponsesForReveal(ctx: Ctx, events: readonly TriggerEvent[]): boolean {
  const reveal = holdingReveal(ctx.state);
  if (!reveal) return false;
  updateFrame(ctx, reveal.frameId, (f) =>
    f.kind === "reveal" ? { ...f, heldResponses: [...(f.heldResponses ?? []), ...events] } : f,
  );
  return true;
}

/**
 * `id` enters play with the toughness keyword while a reveal is in progress: its tough status card waits for the end
 * of that reveal (`Frame<"reveal">.heldToughness`). False, with nothing done, when no reveal is in progress.
 */
export function holdToughnessForReveal(ctx: Ctx, id: InstanceId): boolean {
  const reveal = holdingReveal(ctx.state);
  if (!reveal) return false;
  updateFrame(ctx, reveal.frameId, (f): StackFrame =>
    f.kind === "reveal" ? { ...f, heldToughness: [...(f.heldToughness ?? []), id] } : f,
  );
  // Handed outward, it may be for a character defeated or turned away as unique since: nobody is waiting for that one.
  if (cardsInPlay(ctx.state).includes(id)) {
    emit(ctx, { type: "keywordWaits", keyword: "toughness", instanceId: id, revealInstanceId: reveal.instanceId });
  }
  return true;
}

/**
 * Counts the attack resolving now among those made while a card is being revealed, and returns its number: from 1, over
 * the whole of the outermost reveal, since what a reveal inside it holds ends up there. Null when no reveal is in progress.
 */
export function countAttackDuringReveal(ctx: Ctx): number | null {
  const reveal = ctx.state.stack
    .filter((f): f is Frame<"reveal"> => f.kind === "reveal" && HOLDING.has(f.stage))
    .at(-1);
  if (!reveal) return null;
  const attack = currentActivationFrameId(ctx.state.stack);
  const { count, last } = reveal.attacksMade ?? { count: 0, last: null };
  if (attack !== null && attack === last) return count;
  const attacksMade = { count: count + 1, last: attack };
  updateFrame(ctx, reveal.frameId, (f): StackFrame => (f.kind === "reveal" ? { ...f, attacksMade } : f));
  return attacksMade.count;
}

/** The damage a retaliating character deals to its attacker, `event` being the attack it answers. */
export const retaliateDamage = (
  event: Extract<TriggerEvent, { kind: "characterAttacked" }>,
  amount: number,
): TriggerEvent => ({
  kind: "dealDamage",
  targetInstanceId: event.attackerInstanceId,
  amount,
  sourceInstanceId: event.targetInstanceId,
  fromAttack: false,
  retaliate: true,
});

/**
 * The retaliate the character attacked by `event` has "for this attack" alone: the lasting grants that end with the
 * attack being made now (`grantKeywordUntil` with `until: "endOfAttack"`), none while it has lost retaliate.
 */
function retaliateForThisAttack(ctx: Ctx, id: InstanceId): number {
  const attack = currentActivationFrameId(ctx.state.stack);
  if (attack === null) return 0;
  let granted = 0;
  for (const effect of ctx.state.lastingEffects) {
    if (effect.kind !== "keywordGrant" || effect.loses || effect.keyword.name !== "retaliate") continue;
    if (effect.duration.kind !== "endOfEvent" || effect.duration.frameId !== attack) continue;
    if (lastingReaches(ctx.state, effect, id, ctx.deps)) granted += effect.keyword.value;
  }
  return Math.min(granted, keywordTotal(ctx.state, id, "retaliate", ctx.deps));
}

/**
 * The retaliate that answers `event` waits for the end of the reveal in progress (`Frame<"reveal">.heldRetaliate`).
 * `attack`: its number (`countAttackDuringReveal`). False, with nothing done, when no reveal is in progress.
 */
export function holdRetaliateForReveal(
  ctx: Ctx,
  event: Extract<TriggerEvent, { kind: "characterAttacked" }>,
  attack: number | null,
): boolean {
  if (!holdingReveal(ctx.state)) return false;
  const forThisAttack = retaliateForThisAttack(ctx, event.targetInstanceId);
  return holdRetaliates(ctx, [
    { event, ...(forThisAttack > 0 ? { forThisAttack } : {}), ...(attack !== null ? { attack } : {}) },
  ]);
}

/** Hands `held` to the reveal in progress. False, with nothing done, when there is none. */
export function holdRetaliates(ctx: Ctx, held: readonly HeldRetaliate[]): boolean {
  const reveal = holdingReveal(ctx.state);
  if (!reveal) return false;
  updateFrame(ctx, reveal.frameId, (f): StackFrame =>
    f.kind === "reveal" ? { ...f, heldRetaliate: [...(f.heldRetaliate ?? []), ...held] } : f,
  );
  for (const each of held) {
    // Held with nothing to deal too (it may have some retaliate by then), and nobody is waiting for that one.
    if (heldRetaliateNow(ctx, each) <= 0) continue;
    const instanceId = each.event.targetInstanceId;
    emit(ctx, { type: "keywordWaits", keyword: "retaliate", instanceId, revealInstanceId: reveal.instanceId });
  }
  return true;
}

/**
 * The damage a held retaliate would deal if it resolved now; 0 when it would not happen.
 *
 * The character must be in play to retaliate (RRG 1.8 "Retaliate X", p. 38) and its attacker to take the damage, each
 * the same copy since the attack (`enteredPlaySince`; "Leaves Play", p. 27). The amount is what the character has now,
 * not what it had when attacked: RRG 1.8 "Modifiers" (p. 29) recalculates a value whenever the game state changes, and a
 * character retaliates if it has the keyword "during the window it triggers" (FFG rulings, November 14 and 19, 2024).
 *
 * A grant "for this attack" is added although it has expired, for that attack only (owner decision 2027-01-01, issue
 * #1827): the retaliate answers that attack, so what the character was given for it counts. Lost with the keyword all
 * the same ("'Loses'", p. 27).
 */
export function heldRetaliateNow(ctx: Ctx, held: HeldRetaliate): number {
  const { event, forThisAttack = 0 } = held;
  const inPlay = cardsInPlay(ctx.state);
  const ids = [event.targetInstanceId, event.attackerInstanceId];
  if (ids.some((id) => !inPlay.includes(id) || enteredPlaySince(event, id))) return 0;
  if (losesKeyword(ctx.state, event.targetInstanceId, "retaliate", ctx.deps)) return 0;
  return keywordTotal(ctx.state, event.targetInstanceId, "retaliate", ctx.deps) + forThisAttack;
}
