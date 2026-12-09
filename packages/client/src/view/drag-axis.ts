/**
 * Which way a press is travelling, decided once it has gone `HOLD_SLOP_PX` from where it started: the same rule a
 * card's own hold gesture uses to tell a sideways drag of its row from a vertical scroll (`view/hold-gesture.ts`),
 * so a scroll region that locks its axis by it and a sideways strip inside that region always agree on who owns a
 * press (#1371). Null until then.
 */
import { HOLD_SLOP_PX } from "./hold-gesture.js";

export type DragAxis = "x" | "y";

export function dragAxisOf(dx: number, dy: number, slop: number = HOLD_SLOP_PX): DragAxis | null {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax >= slop && ax > ay) return "x";
  if (ay >= slop && ay >= ax) return "y";
  return null;
}
