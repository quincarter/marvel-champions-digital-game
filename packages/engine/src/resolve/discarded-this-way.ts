/**
 * The cards a discard effect really discarded, for its `bind` ("… if no ally was discarded this way …", Incited
 * Conflict, community pack Namor): `discardFromPlay.bind` and `discardFromHand.bind` (`EffectSpec`). The slot `<bind>`
 * holds each card that reached a discard pile through the effect's own discard, and `<bind>.count` how many.
 *
 * RRG 1.8 "Discard" (p. 16) puts a discarded card in a discard pile, and "Replacement Effect" (p. 37) says a replaced
 * effect "is no longer considered imminent": a discard an "instead" sent elsewhere (a hand, a deck, under a card, out of
 * the game) or cancelled did not happen, so that card was not "discarded this way". So the result is read where the
 * card landed as it moved (its own `cardMoved`, not where it is afterwards), not from what the effect aimed at: a card
 * discarded at once is read right after its move;
 * one whose discard waits for interrupts (`waitsForLeaveInterrupts`, `cardBeingDiscarded`) carries the destination on
 * its event and is read as that event applies (`applyLeavingPlay`, `applyWouldDiscard`). A cancelled or replaced event
 * never applies, so it records nothing, and the replacing effects inherit no report (unlike damage's
 * `Frame<"effects">.replacesReport`, where redirected damage is still the effect's own; ruling November 14, 2024, #34):
 * a card the replacement discards is that replacement's, as `resolve/would-discard.ts` already reads it.
 *
 * A waiting leaving also writes `<bind>.made` as it finishes (`reportResults`): a side effect of `reportTo`, set only on
 * that path, and not "did any discard happen"; read `<bind>.count` or the slot.
 */

import { type Ctx, findFrame, updateFrame } from "../ctx.js";
import type { InstanceId } from "../ids.js";
import type { GameEvent } from "../events.js";
import { resultsDestinations, type ReportTarget, type ResultsDestination } from "../stack.js";
import type { ZoneId } from "../state.js";
import { addFrameSlots, addFrameVars } from "./frames.js";

/** Every kind of discard pile a discard sends a card to (`discardZoneFor`). */
const DISCARD_PILES: ReadonlySet<ZoneId["kind"]> = new Set([
  "discard",
  "encounterDiscard",
  "separateDiscard",
  "scenarioDiscard",
]);

/**
 * Opens the bind once, as the discard effect starts and before any card is discarded: an effect that discards nothing
 * reads an empty slot and a count of 0. It replaces whatever the name held, so a second effect reusing a bind on the
 * same frame reads only its own discards. A chosen hand discard that resumes after a prompt or an interrupt window does
 * not open it again (`executeDiscardFromHand`), so the players already answered keep their cards.
 */
export function openDiscardBind(ctx: Ctx, to: ResultsDestination): void {
  const count = `${to.prefix}.count`;
  updateFrame(ctx, to.frameId, (frame) => {
    if (frame.kind === "event")
      return { ...frame, slots: { ...frame.slots, [to.prefix]: [] }, vars: { ...frame.vars, [count]: 0 } };
    if (frame.kind === "effects" || frame.kind === "ability" || frame.kind === "playCard")
      return { ...frame, bindings: { ...frame.bindings, [to.prefix]: [] }, vars: { ...frame.vars, [count]: 0 } };
    return frame;
  });
}

/**
 * Where `id`'s first move since `since` (`moveMark`) sent it: the move itself, not where the card is now, which a deck
 * reset that move set off may already have changed. Null when it has not moved since.
 */
export function firstLandingSince(ctx: Ctx, id: InstanceId, since: number): ZoneId | null {
  const moved = ctx.events
    .slice(since)
    .find(
      (event): event is Extract<GameEvent, { type: "cardMoved" }> =>
        event.type === "cardMoved" && event.instanceId === id,
    );
  return moved?.to ?? null;
}

/** Where the next moves start in `ctx.events`: taken right before a bound discard moves its card (`recordIfDiscarded`). */
export function moveMark(ctx: Ctx): number {
  return ctx.events.length;
}

/**
 * `id` was just moved by the bound discard: recorded where `report` writes (a `ResultsDestination` is a `ReportTarget`
 * with a prefix) when that move put it in a discard pile. Read from the card's first `cardMoved` since `since`
 * (`moveMark`), not from where the card is now: a card discarded into the pile of an empty deck is shuffled straight
 * into the new deck (RRG 1.8 "Player Deck", p. 33; "Encounter Deck", p. 17; ruling Apr 30, 2026 (3) answer 7), and it
 * was still discarded.
 */
export function recordIfDiscarded(
  ctx: Ctx,
  report: ReportTarget | null | undefined,
  id: InstanceId,
  since: number,
): void {
  const destinations = resultsDestinations(report);
  if (destinations.length === 0) return;
  const landed = firstLandingSince(ctx, id, since);
  if (!landed || !DISCARD_PILES.has(landed.kind)) return;
  for (const { frameId, prefix } of destinations) {
    const frame = findFrame(ctx.state, frameId);
    const bound = frame && "bindings" in frame ? frame.bindings[prefix] : undefined;
    // Once per card: a leaving joined to an earlier one of the same card reports once.
    if (bound?.includes(id)) continue;
    addFrameSlots(ctx, frameId, { [prefix]: [id] });
    addFrameVars(ctx, frameId, { [`${prefix}.count`]: 1 });
  }
}
