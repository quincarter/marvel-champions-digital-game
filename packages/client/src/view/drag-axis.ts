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

/**
 * One press's axis lock (`ui/scroll-region.ts`'s `lockAxisAt`): a locked press reports nothing until `dragAxisOf`
 * decides, then its axis for the rest of the press. Moves of any other pointer are ignored, and a press that starts
 * unlocked is "free" (it scrolls from its first move, as before).
 */
export class AxisLock {
  #from: { readonly id: number; readonly x: number; readonly y: number } | null = null;
  #axis: DragAxis | null = null;

  /** A new press: locked or not. Forgets the last press's axis. */
  start(id: number, x: number, y: number, locked: boolean): void {
    this.#axis = null;
    this.#from = locked ? { id, x, y } : null;
  }

  /** The press ended (or was never ours): nothing is pending. The decided axis stays readable until the next start. */
  end(): void {
    this.#from = null;
  }

  /** Forgets the press entirely. */
  clear(): void {
    this.#from = null;
    this.#axis = null;
  }

  /** The axis the current press settled on; null while undecided or for an unlocked press. */
  get axis(): DragAxis | null {
    return this.#axis;
  }

  /**
   * A move of `id`: "pending" while a locked press is undecided (scroll nothing), "x" or "y" from the move that
   * decides it on, and "free" for an unlocked press or another pointer.
   */
  move(id: number, x: number, y: number): DragAxis | "pending" | "free" {
    if (this.#axis) return this.#axis;
    const from = this.#from;
    if (!from || from.id !== id) return "free";
    const axis = dragAxisOf(x - from.x, y - from.y);
    if (axis === null) return "pending";
    this.#from = null;
    this.#axis = axis;
    return axis;
  }
}
