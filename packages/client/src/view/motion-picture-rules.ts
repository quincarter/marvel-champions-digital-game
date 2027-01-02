/**
 * When a command's motion may be drawn over pictures of the table instead of the table itself (#659), and which presses
 * may go through to the table under the picture. Plain data; `scenes/board/loose/motion-picture.ts` draws them.
 */
import type { LooseMotionPlan, MotionAct } from "./loose-motion.js";
import type { Rect } from "./layout.js";

/** What only moves a copy over a table standing still: everything else reaches into the table as it is drawn. */
const OVER_A_STILL_TABLE: ReadonlySet<MotionAct["kind"]> = new Set([
  "lunge",
  "throw",
  "spend",
  "defeat",
  "power",
  "burst",
]);

/** True for attacks, thwarts, played and discarded cards: the table changes at most once, at the hit, then piles. */
export function fitsPictures(plan: LooseMotionPlan): boolean {
  return plan.acts.every((act) => OVER_A_STILL_TABLE.has(act.kind));
}

/**
 * Whether all a store update says is that a command has been sent (`inFlight`). No part of a table is drawn from that,
 * and building the table again for it held a press back from its motion by a whole draw.
 */
export function onlySent<S extends { readonly inFlight: boolean }>(before: S | null, after: S): boolean {
  if (!before || before.inFlight || !after.inFlight) return false;
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]) as Set<keyof S>;
  keys.delete("inFlight");
  return [...keys].every((key) => before[key] === after[key]);
}

/** The places of one drawn table that answer a press or a look: cards, controls and piles, by key. */
export interface PressMap {
  readonly focusRects: ReadonlyMap<string, Rect>;
  readonly hitRects: ReadonlyMap<string, Rect>;
  readonly pileRects: ReadonlyMap<string, Rect>;
}

/** The key of the smallest place under the point; null on bare table. */
export function placeAt(table: PressMap, x: number, y: number): string | null {
  let found: string | null = null;
  let size = Number.POSITIVE_INFINITY;
  const look = (rects: ReadonlyMap<string, Rect>, keyOf: (key: string) => string): void => {
    for (const [key, rect] of rects) {
      if (x < rect.x || y < rect.y || x >= rect.x + rect.width || y >= rect.y + rect.height) continue;
      const area = rect.width * rect.height;
      if (area >= size) continue;
      size = area;
      found = keyOf(key);
    }
  };
  look(table.focusRects, (key) => key);
  look(table.hitRects, (id) => `card:${id}`);
  look(table.pileRects, (key) => `pile:${key}`);
  return found;
}

/**
 * Whether a press at the point, made on the picture of `seen`, would land on something else on the table underneath:
 * it then ends the motion and does nothing more.
 */
export function landsElsewhere(seen: PressMap, under: PressMap, x: number, y: number): boolean {
  return placeAt(seen, x, y) !== placeAt(under, x, y);
}
