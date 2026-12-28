/**
 * A card in play that a player picked and that is then discarded, on the new tables: held up large, flown to its discard
 * pile, and stamped there. Which cards, and where the card and the stamp are at each moment; no drawing.
 */
import type { GameEvent, InstanceId } from "@mc/engine";
import { bezier } from "./setup-timeline.js";

export const CHOSEN_DISCARD = { heldAt: 450, leavesAt: 1110, pileAt: 1500, stampAt: 1250, total: 2250 } as const;

export interface ChosenDiscard {
  readonly instanceId: InstanceId;
  /** The pile it went to. */
  readonly pile: Extract<Extract<GameEvent, { type: "cardMoved" }>["to"], { kind: "discard" | "encounterDiscard" }>;
}

/** The cards of one command that a player chose and that left play for a discard pile without being defeated. */
export function chosenDiscardsOf(events: readonly GameEvent[]): readonly ChosenDiscard[] {
  const chosen = new Set<string>();
  const defeated = new Set<InstanceId>();
  for (const event of events) {
    if (event.type === "choiceResolved") for (const id of event.selectedOptionIds) chosen.add(id);
    else if (event.type === "characterDefeated") defeated.add(event.instanceId);
  }
  return events.flatMap((event) => {
    if (event.type !== "cardMoved") return [];
    const { instanceId, from, to } = event;
    if (from.kind !== "playArea" && from.kind !== "attachment") return [];
    if (to.kind !== "discard" && to.kind !== "encounterDiscard") return [];
    return chosen.has(instanceId) && !defeated.has(instanceId) ? [{ instanceId, pile: to }] : [];
  });
}

/**
 * The card `ms` in: how far it is from its place to where it is held (`up`, 0 to 1), then from there to the pile
 * (`away`). Null once it has landed.
 */
export function discardPose(ms: number): { readonly up: number; readonly away: number } | null {
  const { heldAt, leavesAt, pileAt } = CHOSEN_DISCARD;
  if (ms >= pileAt) return null;
  if (ms < heldAt) return { up: bezier(0.2, 0.8, 0.3, 1, Math.max(0, ms) / heldAt), away: 0 };
  return { up: 1, away: ms < leavesAt ? 0 : bezier(0.6, 0, 0.8, 0.4, (ms - leavesAt) / (pileAt - leavesAt)) };
}

/** The stamp over the pile `ms` in, or null while there is none. */
export function stampPose(
  ms: number,
): { readonly scale: number; readonly angle: number; readonly alpha: number } | null {
  const { stampAt, total } = CHOSEN_DISCARD;
  if (ms < stampAt || ms >= total) return null;
  const t = (ms - stampAt) / (total - stampAt);
  const mix = (from: number, to: number, share: number): number => from + (to - from) * share;
  if (t < 0.16) return { scale: mix(0.4, 1.12, t / 0.16), angle: mix(-10, -4, t / 0.16), alpha: t / 0.16 };
  if (t < 0.26) return { scale: mix(1.12, 1, (t - 0.16) / 0.1), angle: -4, alpha: 1 };
  if (t < 0.82) return { scale: 1, angle: -4, alpha: 1 };
  const out = (t - 0.82) / 0.18;
  return { scale: mix(1, 1.1, out), angle: -4, alpha: 1 - out };
}
