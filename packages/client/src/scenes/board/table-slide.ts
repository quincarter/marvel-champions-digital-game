/**
 * The cards of a mat sliding to their new places when the two ends of it change over (`schemesMirrored`): each block
 * translates from where it lay, and the rings over the table wait until it is down. Posed by the time passed rather
 * than tweened, so a table drawn again partway carries on where it was.
 */

import type Phaser from "phaser";
import type { TableParts } from "../../table-layouts/table-layout.js";
import type { BoardLayout, Rect } from "../../view/layout.js";
import { schemesMirrored } from "../../view/loose-schemes.js";
import { slideKeyOf } from "./slide-tag.js";

export const SLIDE_MS = 460;

/** `cubic-bezier(.3,.75,.2,1)`: the share of the way gone at share `t` of the time. */
export function slideEase(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const at = (p: number, one: number, two: number): number =>
    3 * (1 - p) * (1 - p) * p * one + 3 * (1 - p) * p * p * two + p * p * p;
  let low = 0;
  let high = 1;
  for (let step = 0; step < 24; step++) {
    const mid = (low + high) / 2;
    if (at(mid, 0.3, 0.2) < t) low = mid;
    else high = mid;
  }
  return at((low + high) / 2, 0.75, 1);
}

export interface SlidTable {
  /** The table layout in use. */
  readonly id: string;
  readonly layout: BoardLayout;
  readonly parts: TableParts;
  /** Where each card lies, by instance id. */
  readonly cards: ReadonlyMap<string, Rect>;
}

type Placed = Phaser.GameObjects.GameObject & {
  x: number;
  y: number;
  visible: boolean;
  setVisible(visible: boolean): unknown;
  /** A row cut to a window (`ui/rex.ts`'s `setMask`): the shape that cuts it. */
  mask?: { readonly maskGameObject?: Placed | null } | null;
};

/** The pieces of the table that lie on the mat that turns round. */
const BLOCKS = ["threat", "enemies", "encounter"] as const;

/** Whether `after` is the same table as `before` with the ends of its mat changed over. */
export function turnedRound(before: SlidTable, after: SlidTable): boolean {
  const same = (a: BoardLayout, b: BoardLayout): boolean =>
    a.viewport.width === b.viewport.width && a.viewport.height === b.viewport.height && a.formFactor === b.formFactor;
  return (
    before.id === after.id &&
    before.layout.looseCards === true &&
    after.layout.looseCards === true &&
    same(before.layout, after.layout) &&
    schemesMirrored(before.layout.zones) !== schemesMirrored(after.layout.zones)
  );
}

/** `table` as it shows with `left` of the way still to go from `from`: where a slide starting now starts. */
function partWay(table: SlidTable, from: SlidTable, left: number): SlidTable {
  const between = (to: Rect, was: Rect | null | undefined): Rect =>
    was ? { ...to, x: to.x + (was.x - to.x) * left, y: to.y + (was.y - to.y) * left } : to;
  const earlier: Readonly<Record<string, Rect | null | undefined>> = { ...from.layout.zones };
  const zones = Object.fromEntries(
    Object.entries(table.layout.zones).map(([name, rect]) => [name, rect && between(rect, earlier[name])]),
  ) as unknown as BoardLayout["zones"];
  const cards = new Map([...table.cards].map(([id, rect]) => [id, between(rect, from.cards.get(id))]));
  return { ...table, layout: { ...table.layout, zones }, cards };
}

export class TableSlide {
  #last: SlidTable | null = null;
  /** Where things lay before the slide under way. */
  #from: SlidTable | null = null;
  #startedAt = 0;
  #moving: { readonly object: Placed; readonly x: number; readonly y: number; readonly dx: number; dy: number }[] = [];
  #hidden: Placed[] = [];

  get running(): boolean {
    return this.#from !== null && performance.now() - this.#startedAt < SLIDE_MS;
  }

  /** Begun and not yet ended, its time up or not. */
  get active(): boolean {
    return this.#from !== null;
  }

  /** The table closes: nothing of this game's is slid from in the next. */
  reset(): void {
    this.end();
    this.#last = null;
  }

  /** The share of the way still to go. */
  #left(): number {
    return 1 - slideEase((performance.now() - this.#startedAt) / SLIDE_MS);
  }

  /**
   * Takes note of the table just drawn. True where a slide begins with it; one already under way takes up the new
   * objects. `still` draws it in place (reduced motion, or a change of layout under way).
   */
  drawn(table: SlidTable, still: boolean): boolean {
    const before = this.#last;
    this.#last = { ...table, cards: new Map(table.cards) };
    // What was moving is gone with the draw.
    this.#moving = [];
    this.#hidden = [];
    const turned = before !== null && !still && turnedRound(before, table);
    if (turned) {
      // Changed back before it was down: from where the cards are now, not from where they were going.
      this.#from = this.#from && this.running ? partWay(before, this.#from, this.#left()) : before;
      this.#startedAt = performance.now();
    } else if (still || !this.running || (before && turnedRound(before, table))) this.#from = null;
    if (!this.#from) return false;
    this.#take(this.#from, table);
    this.pose();
    return turned;
  }

  #take(from: SlidTable, to: SlidTable): void {
    const zones = (table: SlidTable): Readonly<Record<string, Rect | null | undefined>> => ({ ...table.layout.zones });
    const [was, is] = [zones(from), zones(to)];
    for (const block of BLOCKS)
      for (const made of to.parts.get(block) ?? []) {
        const object = made as Placed;
        const key = slideKeyOf(made) ?? block;
        const a = was[key] ?? from.cards.get(key) ?? was[block];
        const b = is[key] ?? to.cards.get(key) ?? is[block];
        if (!a || !b) continue;
        const [dx, dy] = [a.x - b.x, a.y - b.y];
        // A row's window goes with its cards, or they would come into view only as they reach it.
        for (const each of [object, object.mask?.maskGameObject]) {
          if (!each || this.#moving.some((moving) => moving.object === each)) continue;
          this.#moving.push({ object: each, x: each.x, y: each.y, dx, dy });
        }
      }
    this.#hidden = [...(to.parts.get("marks") ?? [])].map((made) => made as Placed).filter((mark) => mark.visible);
    for (const mark of this.#hidden) mark.setVisible?.(false);
  }

  /** Puts everything where it is by now. */
  pose(): void {
    const left = this.#left();
    for (const each of this.#moving) {
      each.object.x = each.x + each.dx * left;
      each.object.y = each.y + each.dy * left;
    }
  }

  /** Ends a slide under way with everything in place. */
  end(): void {
    if (!this.#from) return;
    this.#from = null;
    for (const each of this.#moving) {
      each.object.x = each.x;
      each.object.y = each.y;
    }
    for (const mark of this.#hidden) mark.setVisible?.(true);
    this.#moving = [];
    this.#hidden = [];
  }
}
