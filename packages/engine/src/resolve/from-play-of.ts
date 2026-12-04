import type { InstanceId } from "../ids.js";
import { damageSourceCard } from "../rules.js";
import { playFrameOf } from "../stack.js";
import type { GameState } from "../state.js";
import type { TriggerEvent } from "../trigger-events.js";

/**
 * The card a damage, threat removal or healing is done by, when that card is being played (`EventPattern.fromPlayOf`,
 * issue #1171), else null. The card is the one the event names as doing it, as `played-event-results.ts` reads it:
 * damage's `damageSourceCard` (an "(attack)" ability's `viaInstanceId`, else its source); a removal's thwart's ability
 * card (`thwart.sourceInstanceId`, the thwarting identity being the removal's source), else its source; healing's
 * source. Being played: a `playCard` frame for it is still on the stack, so its effects resolve as part of the play.
 */
export function playedCardDoing(state: GameState, event: TriggerEvent): InstanceId | null {
  const card =
    event.kind === "dealDamage"
      ? damageSourceCard(event)
      : event.kind === "removeThreat"
        ? (thwartCardOf(state, event) ?? event.sourceInstanceId)
        : event.kind === "healDamage"
          ? (event.sourceInstanceId ?? null)
          : null;
  return card !== null && playFrameOf(state.stack, card) !== undefined ? card : null;
}

function thwartCardOf(state: GameState, event: Extract<TriggerEvent, { kind: "removeThreat" }>): InstanceId | null {
  if (!event.parentFrameId) return null;
  const parent = state.stack.find((frame) => frame.frameId === event.parentFrameId);
  return parent?.kind === "event" && parent.event.kind === "thwart" ? (parent.event.sourceInstanceId ?? null) : null;
}
