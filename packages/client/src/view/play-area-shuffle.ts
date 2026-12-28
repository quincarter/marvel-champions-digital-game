/**
 * The play area's cards sliding to their new places when the Sort button steps the order (#1584).
 *
 * Held as data, like the Board's other motions (`scenes/board/motion.ts`): every Board draw clears the display list, so
 * each draw asks where a card is along its slide and draws it there. Every draw tells it where it put each card
 * (`drawn`), in the row's own x before its scroll, so a scroll between draws (which moves the strip, not the cards)
 * never shifts where a slide starts. A step of the order (`start`) takes those places as the slide's start, and the
 * draws that follow move each card from there to its new slot. The slide's clock starts at its first draw, so that draw
 * shows every card exactly where it was. A step while the cards are still sliding starts from where they are.
 */

import { motion } from "../tokens.js";
import { clampedProgress, cubicBezier, lerp } from "./motion-math.js";

/** How long past its time a slide waits for a draw to land the cards before it stops asking for redraws. */
const END_GRACE_MS = 120;

const easeOutCubic = (t: number): number => 1 - (1 - t) ** 3;
const easeInOut = cubicBezier(0.42, 0, 0.58, 1);

/** The hand's sort as drawn (#659): the cards set off one after another and lift as they pass each other. */
export const HAND_SORT: ShuffleStyle = { durationMs: 380, staggerMs: 20, mostStaggerMs: 120, liftPx: 26 };

export interface ShuffleStyle {
  readonly durationMs: number;
  /** Between one card's setting off and the next, by its new place in the row, up to the most. */
  readonly staggerMs: number;
  readonly mostStaggerMs: number;
  /** How high a moving card is at the middle of its way. */
  readonly liftPx: number;
}

export interface Stand {
  readonly y: number;
  readonly angle: number;
}

export class PlayAreaShuffle {
  /** Each card's x in the row at the last draw, before the row's scroll, by instance id. */
  #lastDrawn = new Map<string, number>();
  /** Where each card starts its slide, while one runs. */
  #from: ReadonlyMap<string, number> | null = null;
  /** Where each card stood up and down and how it leaned, for a row that is a fan. */
  #lastStood = new Map<string, Stand>();
  #stoodFrom: ReadonlyMap<string, Stand> = new Map();
  /** When the order stepped. */
  #steppedAt = 0;
  /** When the slide's first draw happened: its clock. Null until then. */
  #clock: number | null = null;
  /** How many slides have started, and where the last one's first draw put each card on screen, for the e2e. */
  #started = 0;
  #firstDraw: ReadonlyMap<string, number> = new Map();

  readonly #plain: ShuffleStyle;
  /** How the slide now running moves. */
  #style: ShuffleStyle;

  /** `durationMs`: a plain slide's, all cards together and flat on the table. */
  constructor(durationMs: number = motion.cardMoveMs + 80) {
    this.#plain = { durationMs, staggerMs: 0, mostStaggerMs: 0, liftPx: 0 };
    this.#style = this.#plain;
  }

  /** The order just stepped: the cards slide from where they were last drawn, plainly or in `style`. */
  start(now: number, style?: ShuffleStyle): void {
    if (this.#lastDrawn.size === 0) return;
    this.#style = style ?? this.#plain;
    this.#from = new Map(this.#lastDrawn);
    this.#stoodFrom = new Map(this.#lastStood);
    this.#steppedAt = now;
    this.#clock = null;
    this.#started++;
  }

  get slidesStarted(): number {
    return this.#started;
  }

  /** Where the last slide's first draw put each card on screen (its x after the row's scroll), kept after it ends. */
  get firstDraw(): ReadonlyMap<string, number> {
    return this.#firstDraw;
  }

  /**
   * Whether the Board should keep redrawing for the slide: until a draw puts every card in its slot, or a little past
   * the slide's time when nothing draws the play area (the phone's other tabs), so the redraws never run on.
   */
  running(now: number): boolean {
    if (this.#from === null) return false;
    if (now - (this.#clock ?? this.#steppedAt) >= this.#total + END_GRACE_MS) this.#from = null;
    return this.#from !== null;
  }

  /**
   * Where to draw the card `id` whose slot is at row x `to`: partway from its old place while a slide runs. `index` is
   * its place in the new order.
   */
  xFor(id: string, to: number, now: number, index = 0): number {
    const from = this.#from?.get(id);
    if (from === undefined) return to;
    return lerp(from, to, this.#share(now, index));
  }

  /** How high the card `id` stands and how it leans, on its way to `to`. */
  standFor(id: string, to: Stand, now: number, index = 0): Stand {
    const from = this.#from?.has(id) ? this.#stoodFrom.get(id) : undefined;
    if (!from) return to;
    const share = this.#share(now, index);
    return { y: lerp(from.y, to.y, share), angle: lerp(from.angle, to.angle, share) };
  }

  /** How far above its row the card `id` is as it passes the others; 0 for one that stays put. */
  liftFor(id: string, to: number, now: number, index = 0): number {
    const from = this.#from?.get(id);
    if (from === undefined || from === to || this.#style.liftPx === 0) return 0;
    const share = this.#share(now, index);
    return this.#style.liftPx * (1 - Math.abs(2 * share - 1));
  }

  get #total(): number {
    return this.#style.durationMs + this.#style.mostStaggerMs;
  }

  #share(now: number, index: number): number {
    const { durationMs, staggerMs, mostStaggerMs } = this.#style;
    const elapsed = this.#clock === null ? 0 : now - this.#clock;
    const share = clampedProgress(elapsed - Math.min(mostStaggerMs, index * staggerMs), durationMs);
    return staggerMs > 0 ? easeInOut(share) : easeOutCubic(share);
  }

  /**
   * Where this draw put each card (row x, before the scroll `scrollX`), the start of the next slide. The slide's first
   * draw starts its clock; a draw at the slide's end ends it.
   */
  drawn(places: ReadonlyMap<string, number>, now: number, scrollX = 0, stands?: ReadonlyMap<string, Stand>): void {
    this.#lastDrawn = new Map(places);
    this.#lastStood = new Map(stands);
    if (this.#from === null) return;
    if (this.#clock === null) {
      this.#clock = now;
      this.#firstDraw = new Map([...places].map(([id, x]) => [id, x - scrollX]));
    } else if (now - this.#clock >= this.#total) this.#from = null;
  }

  /** The play area went away (a new game, an empty row): nothing to slide from. */
  reset(): void {
    this.#lastDrawn.clear();
    this.#lastStood.clear();
    this.#from = null;
    this.#clock = null;
  }
}
