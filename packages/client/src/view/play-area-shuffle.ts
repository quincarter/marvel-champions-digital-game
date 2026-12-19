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
import { clampedProgress, lerp } from "./motion-math.js";

/** How long past its time a slide waits for a draw to land the cards before it stops asking for redraws. */
const END_GRACE_MS = 120;

const easeOutCubic = (t: number): number => 1 - (1 - t) ** 3;

export class PlayAreaShuffle {
  /** Each card's x in the row at the last draw, before the row's scroll, by instance id. */
  #lastDrawn = new Map<string, number>();
  /** Where each card starts its slide, while one runs. */
  #from: ReadonlyMap<string, number> | null = null;
  /** When the order stepped. */
  #steppedAt = 0;
  /** When the slide's first draw happened: its clock. Null until then. */
  #clock: number | null = null;
  /** How many slides have started, and where the last one's first draw put each card on screen, for the e2e. */
  #started = 0;
  #firstDraw: ReadonlyMap<string, number> = new Map();

  constructor(private readonly durationMs: number = motion.cardMoveMs + 80) {}

  /** The order just stepped: the cards slide from where they were last drawn. */
  start(now: number): void {
    if (this.#lastDrawn.size === 0) return;
    this.#from = new Map(this.#lastDrawn);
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
    if (now - (this.#clock ?? this.#steppedAt) >= this.durationMs + END_GRACE_MS) this.#from = null;
    return this.#from !== null;
  }

  /** Where to draw the card `id` whose slot is at row x `to`: partway from its old place while a slide runs. */
  xFor(id: string, to: number, now: number): number {
    const from = this.#from?.get(id);
    if (from === undefined) return to;
    const elapsed = this.#clock === null ? 0 : now - this.#clock;
    return lerp(from, to, easeOutCubic(clampedProgress(elapsed, this.durationMs)));
  }

  /**
   * Where this draw put each card (row x, before the scroll `scrollX`), the start of the next slide. The slide's first
   * draw starts its clock; a draw at the slide's end ends it.
   */
  drawn(places: ReadonlyMap<string, number>, now: number, scrollX = 0): void {
    this.#lastDrawn = new Map(places);
    if (this.#from === null) return;
    if (this.#clock === null) {
      this.#clock = now;
      this.#firstDraw = new Map([...places].map(([id, x]) => [id, x - scrollX]));
    } else if (now - this.#clock >= this.durationMs) this.#from = null;
  }

  /** The play area went away (a new game, an empty row): nothing to slide from. */
  reset(): void {
    this.#lastDrawn.clear();
    this.#from = null;
    this.#clock = null;
  }
}
