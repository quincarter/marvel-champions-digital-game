/**
 * A closed stack changing its front card: the front place widens and the old one narrows. Each card shows through a
 * window that goes from where it showed to where it shows now; the windows share out the stack's place all the way, so
 * nothing opens between them. Pure geometry and time (`scenes/board/loose/stack-motion.ts` moves the objects).
 */

import type { Rect } from "./layout.js";
import { lerp } from "./motion-math.js";
import { FAN_MS, type StackCard } from "./stack-fan.js";

/** `cubic-bezier(.3,.85,.3,1)`: the share of the way gone at share `t` of the time. */
export function swipeEase(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const at = (p: number, one: number, two: number): number =>
    3 * (1 - p) * (1 - p) * p * one + 3 * (1 - p) * p * p * two + p * p * p;
  let low = 0;
  let high = 1;
  for (let step = 0; step < 24; step++) {
    const mid = (low + high) / 2;
    if (at(mid, 0.3, 0.3) < t) low = mid;
    else high = mid;
  }
  return at((low + high) / 2, 0.85, 1);
}

/** Where each card of a stack shows, by its id. */
export type Windows = ReadonlyMap<string, Rect>;

/** A card with no strip has a window of no width at the end of the stack it lies beyond. */
export function stackWindows(ids: readonly string[], area: Rect, lie: readonly StackCard[]): Windows {
  const shown = new Map(lie.map((card) => [card.index, card.shown]));
  const first = lie[0]!.index;
  return new Map(
    ids.map((id, index): [string, Rect] => [
      id,
      shown.get(index) ?? { ...area, x: index < first ? area.x : area.x + area.width, width: 0 },
    ]),
  );
}

export function windowAt(from: Rect, to: Rect, share: number): Rect {
  return {
    x: lerp(from.x, to.x, share),
    y: lerp(from.y, to.y, share),
    width: lerp(from.width, to.width, share),
    height: lerp(from.height, to.height, share),
  };
}

export interface Slide {
  readonly from: Windows;
  readonly to: Windows;
  readonly startedAt: number;
}

export const slideShare = (slide: Slide, now: number): number => swipeEase((now - slide.startedAt) / FAN_MS);

interface Seen {
  /** The last draw that had it as a closed stack. */
  readonly draw: number;
  /** The same cards in the same place: anything else is a new stack, which jumps. */
  readonly key: string;
  readonly front: number;
  readonly to: Windows;
  readonly slide: Slide | null;
}

/** What each stack looked like when it was last drawn, and the slide under way on it. */
export class StackSlides {
  readonly #seen = new Map<string, Seen>();
  #draw = 0;

  /** The table is about to be drawn. A stack that a draw leaves out is forgotten: it comes back at rest. */
  nextDraw(): void {
    this.#draw++;
  }

  /**
   * Takes note of a stack as it is being drawn: the slide to pose it by, or null at rest. A change of its front card
   * starts one, from wherever the windows are by now; `still` (reduced motion) jumps.
   */
  drawn(
    group: string,
    ids: readonly string[],
    area: Rect,
    front: number,
    to: Windows,
    now: number,
    still: boolean,
  ): Slide | null {
    const key = `${ids.join()}|${area.x},${area.y},${area.width},${area.height}`;
    const seen = this.#seen.get(group);
    const last = seen && this.#draw - seen.draw <= 1 ? seen : undefined;
    const running = last?.slide && now - last.slide.startedAt < FAN_MS ? last.slide : null;
    let slide = running;
    if (!last || last.key !== key || still) slide = null;
    else if (last.front !== front) {
      const share = running ? slideShare(running, now) : 1;
      const from = running
        ? new Map(ids.map((id) => [id, windowAt(running.from.get(id)!, running.to.get(id)!, share)]))
        : last.to;
      slide = { from, to, startedAt: now };
    }
    this.#seen.set(group, { draw: this.#draw, key, front, to, slide });
    return slide;
  }

  reset(): void {
    this.#seen.clear();
  }
}
