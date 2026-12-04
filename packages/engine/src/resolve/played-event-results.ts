import type { Ctx } from "../ctx.js";
import type { InstanceId } from "../ids.js";
import { cardOf } from "../query.js";
import { damageSourceCard } from "../rules.js";
import { categoriesOf } from "../select.js";
import { PLAYED_DAMAGED_ENEMIES_SLOT, PLAYED_THREAT_REMOVED_FROM_SLOT, playFrameOf } from "../stack.js";
import type { TriggerEvent } from "../trigger-events.js";
import { addFrameSlots } from "./frames.js";

/**
 * What one played event did, kept on its `playCard` frame while it resolves and carried by its `cardPlayed` (issues
 * #1202 Afterburn, #1203 Force Majeure): "after you play an event that damages an enemy", "after you remove any amount
 * of threat from 2 or more schemes with a single event".
 *
 * The event's doings are told apart by the card each damage or removal names, never by what is on the stack above
 * its play: a response another card makes while the event resolves is that card's, not the event's. Damage names its
 * card as `viaInstanceId` (an "(attack)" ability's damage, whose source is the attacking identity) or else as its
 * source (`damageSourceCard`); a thwart's removal names the thwarting identity as its source and the ability's card on
 * the thwart (`thwart.sourceInstanceId`).
 */
function recordFor(ctx: Ctx, cardId: InstanceId | null | undefined, slot: string, id: InstanceId): void {
  if (!cardId || cardOf(ctx.state, cardId)?.type !== "event") return;
  const play = playFrameOf(ctx.state.stack, cardId);
  if (play) addFrameSlots(ctx, play.frameId, { [slot]: [id] });
}

/** Damage `taken` > 0 placed on an enemy: noted for the event it came from, if that event is being played. */
export function notePlayedEventDamage(
  ctx: Ctx,
  event: Extract<TriggerEvent, { kind: "dealDamage" }>,
  taken: number,
): void {
  // "Damages an enemy": the enemy took damage (as "attacks and damages", `recordDamageTaken`), not damage a tough
  // status card or a prevention stopped.
  if (taken <= 0 || !categoriesOf(ctx.state, event.targetInstanceId).includes("enemy")) return;
  recordFor(ctx, damageSourceCard(event), PLAYED_DAMAGED_ENEMIES_SLOT, event.targetInstanceId);
}

/** Threat `removed` > 0 from a scheme: noted for the event that removed it, if that event is being played. */
export function notePlayedEventThreatRemoved(
  ctx: Ctx,
  event: Extract<TriggerEvent, { kind: "removeThreat" }>,
  thwart: Extract<TriggerEvent, { kind: "thwart" }> | null,
  removed: number,
): void {
  if (removed <= 0) return;
  const cardId = thwart?.sourceInstanceId ?? event.sourceInstanceId;
  recordFor(ctx, cardId, PLAYED_THREAT_REMOVED_FROM_SLOT, event.schemeInstanceId);
}
