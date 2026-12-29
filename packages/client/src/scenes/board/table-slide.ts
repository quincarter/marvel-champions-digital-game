/**
 * The table sliding to its new places when the player changes an option of its layout:
 *
 *  - the two ends of a mat change over (`schemesMirrored`): each block translates from where it lay;
 *  - the hero's and the villain's own cards are shown, tucked or hidden: those go their own way
 *    (`character-card-slide.ts`), and what makes room for them slides along with the cards in play, which their
 *    groups' motion moves (`loose/group-motion.ts`).
 *
 * The rings over a mat wait until it is down. Posed by the time passed rather than tweened, so a table drawn again
 * partway carries on where it was.
 */

import type Phaser from "phaser";
import type { LayoutOptionValues } from "../../settings.js";
import type { TablePart, TableParts } from "../../table-layouts/table-layout.js";
import type { CardSpot } from "../../view/character-card.js";
import type { BoardLayout, Rect } from "../../view/layout.js";
import { schemesMirrored } from "../../view/loose-schemes.js";
import { FAN_MS } from "../../view/stack-fan.js";
import { swipeEase } from "../../view/stack-slide.js";
import { CharacterCardSlide, leaves, type CardPart, type SideCards } from "./character-card-slide.js";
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
  /** What the player set on this layout. */
  readonly options?: LayoutOptionValues;
  /** The hero's and the villain's own cards on their sides. */
  readonly sideCards?: SideCards;
  /** Whether an object drawn is a card's that its group's own motion takes to its place. */
  readonly grouped?: (object: object) => boolean;
  /** All that is drawn over the two sides, but for the cards on the table between them. */
  readonly above?: () => readonly object[];
}

/** Which of the two a slide is. */
export type SlideKind = "mat" | "cards";

type Placed = Phaser.GameObjects.GameObject & {
  x: number;
  y: number;
  visible: boolean;
  setVisible(visible: boolean): unknown;
  /** A row cut to a window (`ui/rex.ts`'s `setMask`): the shape that cuts it. */
  mask?: { readonly maskGameObject?: Placed | null } | null;
};

/** The pieces of the table that move: those on the mat that turns round, or all that makes room for a side's card. */
const BLOCKS: Readonly<Record<SlideKind, readonly TablePart[]>> = {
  mat: ["threat", "enemies", "encounter"],
  cards: ["threat", "enemies", "encounter", "me", "villain", "playArea", "myPiles", "team"],
};

/** The two sides of the table. */
const SIDES: readonly TablePart[] = ["me", "villain"];

type Laid = Pick<SlidTable, "id" | "layout" | "options">;

/** The same layout on a screen of the same size. */
function sameTable({ id, layout: a }: Laid, { id: other, layout: b }: Laid): boolean {
  return (
    id === other &&
    a.looseCards === true &&
    b.looseCards === true &&
    a.viewport.width === b.viewport.width &&
    a.viewport.height === b.viewport.height &&
    a.formFactor === b.formFactor
  );
}

/** Whether `after` is the same table as `before` with the ends of its mat changed over. */
export const turnedRound = (before: Laid, after: Laid): boolean =>
  sameTable(before, after) && schemesMirrored(before.layout.zones) !== schemesMirrored(after.layout.zones);

/**
 * Whether the player has just picked another place for the sides' own cards. Only their pick counts: a table with less
 * height for a while (a villain phase along its foot) leaves the cards out by itself.
 */
export function cardsPicked(before: Laid & Pick<SlidTable, "sideCards">, after: Laid): boolean {
  const [was, is] = [before.options ?? {}, after.options ?? {}];
  const picked = [...new Set([...Object.keys(was), ...Object.keys(is)])].some((key) => was[key] !== is[key]);
  const [had, has] = [before, after].map(({ layout }) => layout.sides?.hero.card);
  // Under a face none can be stood up to read, so there "shown" looks as "hidden" does: nothing moves between them.
  const seen =
    [...(before.sideCards?.values() ?? [])].some(({ drawn }) => drawn !== null) ||
    has?.mode === "tucked" ||
    (has !== undefined && has.under !== "foot");
  return picked && sameTable(before, after) && had?.mode !== has?.mode && seen;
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

/** What a table about to be drawn sets sliding. */
export interface SlideAhead {
  readonly slides: SlideKind | null;
  /** The sides' own cards it may no longer show, as they were drawn: still to be seen going, so it draws them again. */
  readonly leaving: ReadonlyMap<string, CardSpot>;
}

export class TableSlide {
  #last: SlidTable | null = null;
  /** Where things lay before the slide under way. */
  #from: SlidTable | null = null;
  #kind: SlideKind = "mat";
  #startedAt = 0;
  #moving: { readonly object: Placed; readonly x: number; readonly y: number; readonly dx: number; dy: number }[] = [];
  #hidden: Placed[] = [];
  readonly #cards = new CharacterCardSlide();

  get running(): boolean {
    return this.#from !== null && this.#passed() < Math.max(SLIDE_MS, this.#cards.lasts);
  }

  /** Begun and not yet ended, its time up or not. */
  get active(): boolean {
    return this.#from !== null;
  }

  /** The cards in play are on their way along with it. */
  get glides(): boolean {
    return this.#from !== null && this.#kind === "cards";
  }

  /** The table closes: nothing of this game's is slid from in the next. */
  reset(): void {
    this.end();
    this.#last = null;
  }

  #passed(): number {
    return performance.now() - this.#startedAt;
  }

  /** The share of the way still to go. */
  #left(): number {
    // In step with the cards that make room.
    if (this.#kind === "cards") return 1 - swipeEase(this.#passed() / FAN_MS);
    return 1 - slideEase(this.#passed() / SLIDE_MS);
  }

  #sameAsLast(table: Laid): boolean {
    return this.#last !== null && sameTable(this.#last, table);
  }

  /** What the player changed between the last draw and `table`, if that sets the table sliding. */
  #begins(table: Laid, still: boolean): SlideKind | null {
    const before = this.#last;
    if (!before || still) return null;
    return turnedRound(before, table) ? "mat" : cardsPicked(before, table) ? "cards" : null;
  }

  /** What the table about to be drawn as `table` sets sliding, and what it has to put down for that. */
  ahead(table: Laid, still: boolean): SlideAhead {
    const slides = this.#begins(table, still);
    const going = slides === "cards" || (!still && this.running && this.#kind === "cards" && this.#sameAsLast(table));
    const cards = going ? [...(this.#last?.sideCards ?? [])] : [];
    return {
      slides,
      leaving: new Map(cards.flatMap(([id, { drawn }]) => (drawn ? [[id, drawn.spot] as const] : []))),
    };
  }

  /**
   * Takes note of the table just drawn, and says which slide begins with it, if one does; one already under way takes
   * up the new objects. `still` draws it in place (reduced motion, or a change of layout under way).
   */
  drawn(table: SlidTable, still: boolean): SlideKind | null {
    const before = this.#last;
    const begins = this.#begins(table, still);
    // On a screen turned or resized meanwhile, nothing lies where it set out from.
    // One whose time ran out during the draw is ended by the next frame, which draws the table without what was leaving.
    const drawnGoing = !still && this.#from !== null && [...(table.sideCards?.values() ?? [])].some(leaves);
    const running = (this.running || drawnGoing) && this.#sameAsLast(table);
    this.#last = { ...table, cards: new Map(table.cards) };
    // What was moving is gone with the draw.
    this.#moving = [];
    this.#hidden = [];
    if (before && begins) {
      const passed = running ? this.#passed() : null;
      // Changed back before it was down: from where the cards are now, not from where they were going.
      this.#from = this.#from && running ? partWay(before, this.#from, this.#left()) : before;
      this.#cards.start(before.sideCards ?? new Map(), table.sideCards ?? new Map(), passed);
      this.#startedAt = performance.now();
      this.#kind = begins;
    } else if (still || !running) {
      this.#from = null;
      this.#cards.end();
    }
    if (!this.#from) return null;
    this.#take(this.#from, table);
    const drawnAs = (part: TablePart) => (table.parts.get(part) ?? []) as readonly CardPart[];
    this.#cards.take(table.sideCards ?? new Map(), SIDES.map(drawnAs), (table.above?.() ?? []) as readonly CardPart[]);
    this.pose();
    return begins;
  }

  #take(from: SlidTable, to: SlidTable): void {
    const zones = (table: SlidTable): Readonly<Record<string, Rect | null | undefined>> => ({ ...table.layout.zones });
    const [was, is] = [zones(from), zones(to)];
    const own = new Set<unknown>([...(to.sideCards?.values() ?? [])].flatMap(({ drawn }) => drawn?.parts ?? []));
    for (const block of BLOCKS[this.#kind])
      for (const made of to.parts.get(block) ?? []) {
        if (own.has(made)) continue;
        const grouped = this.#kind === "cards" && to.grouped?.(made) === true;
        const object = made as Placed;
        const key = slideKeyOf(made) ?? block;
        const a = was[key] ?? from.cards.get(key) ?? was[block];
        const b = is[key] ?? to.cards.get(key) ?? is[block];
        if (!a || !b) continue;
        const [dx, dy] = [a.x - b.x, a.y - b.y];
        // A row's window goes with its cards, or they would come into view only as they reach it.
        for (const each of [grouped ? null : object, object.mask?.maskGameObject]) {
          if (!each || this.#moving.some((moving) => moving.object === each)) continue;
          this.#moving.push({ object: each, x: each.x, y: each.y, dx, dy });
        }
      }
    // Those over cards that are only making room wait with the cards themselves (`loose/group-motion.ts`).
    if (this.#kind === "cards") return;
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
    this.#cards.pose(this.#passed());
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
    this.#cards.end();
  }
}
