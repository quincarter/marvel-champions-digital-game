/**
 * Which cards in play lie as one stack on a table of loose cards: copies of one card with nothing on them to tell apart
 * but being used, so a press on the stack uses a ready one. A copy that differs (damaged, holding something, other
 * counters or statuses) lies apart. `view/loose-play-area.ts` decides when copies need to stack at all.
 */
import type { InstanceId } from "@mc/engine";
import type { CharacterPanel } from "./board-model.js";
import type { FocusTarget } from "./focus.js";

/** What two cards must share to stack; null for a card that never does. */
export function copyStackKey(panel: CharacterPanel): string | null {
  if (panel.attachments.length > 0 || panel.tuckedCount > 0 || panel.heldBy) return null;
  const {
    instanceId: _id,
    exhausted: _exhausted,
    disabledActions: _disabled,
    attachments: _a,
    tucked: _t,
    ...shown
  } = panel;
  return JSON.stringify(shown);
}

/** A card as one of a stack: whether it is ready, and whether something on it can be used now. */
export interface CopyState {
  readonly ready: boolean;
  readonly usable: boolean;
}

/** The copy that lies on top, the one a press on the stack reaches: a usable one, else a ready one, else the first. */
export function frontCopy(copies: readonly CopyState[]): number {
  const usable = copies.findIndex((copy) => copy.usable && copy.ready);
  if (usable >= 0) return usable;
  const anyUsable = copies.findIndex((copy) => copy.usable);
  if (anyUsable >= 0) return anyUsable;
  return Math.max(
    0,
    copies.findIndex((copy) => copy.ready),
  );
}

/** Focus on a card now lying under a copy of it (it was just used) moves to the one on top. */
export function focusOnTop(focus: FocusTarget | null, under: ReadonlyMap<InstanceId, InstanceId>): FocusTarget | null {
  const top = focus?.kind === "card" ? under.get(focus.instanceId) : undefined;
  return top ? { kind: "card", instanceId: top } : focus;
}
