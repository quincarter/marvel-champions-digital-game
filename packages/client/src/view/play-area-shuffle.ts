/**
 * The play area's cards sliding to their new places when the Sort button steps the order (#1584).
 *
 * Held as data, like the Board's other motions (`scenes/board/motion.ts`): every Board draw clears the display list, so
 * each draw asks where a card is along its slide and draws it there. Every draw tells it where each card was drawn on
 * row (`drawn`), in the row's own unscrolled x, so a scroll between draws (which moves the strip, not the cards) never
 * shifts where a slide starts;; a step of the order (`start`) takes those places as the slide's start, and the draws that follow
 * move each card from there to its new slot. A step while the cards are still sliding starts from where they are.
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
  #startedAt = 0;
  /** How many slides have started, and where the last one started each card, for the e2e (`playAreaSlides`). */
  #started = 0;
  #lastStart: ReadonlyMap<string, number> = new Map();

  constructor(private readonly durationMs: number = motion.cardMoveMs + 80) {}

  /** The order just stepped: the cards slide from where they were last drawn. */
  start(now: number): void {
    if (this.#lastDrawn.size === 0) return;
    this.#from = new Map(this.#lastDrawn);
    this.#startedAt = now;
    this.#started++;
    this.#lastStart = this.#from;
  }

  get slidesStarted(): number {
    return this.#started;
  }

  /** Where the last slide started each card (row x), kept after it ends. */
  get lastStart(): ReadonlyMap<string, number> {
    return this.#lastStart;
  }

  /**
   * Whether the Board should keep redrawing for the slide: until a draw puts every card in its slot, or a little past
   * the slide's time when nothing draws the play area (the phone's other tabs), so the redraws never run on.
   */
  running(now: number): boolean {
    if (this.#from === null) return false;
    if (now - this.#startedAt >= this.durationMs + END_GRACE_MS) this.#from = null;
    return this.#from !== null;
  }

  /** Where to draw the card `id` whose slot is at row x `to`: partway from its old place while a slide runs. */
  xFor(id: string, to: number, now: number): number {
    const from = this.#from?.get(id);
    if (from === undefined) return to;
    const progress = clampedProgress(now - this.#startedAt, this.durationMs);
    return lerp(from, to, easeOutCubic(progress));
  }

  /** Where this draw put each card (row x, before the scroll), the start of the next slide. A draw at the slide's end ends it. */
  drawn(places: ReadonlyMap<string, number>, now: number): void {
    this.#lastDrawn = new Map(places);
    if (this.#from !== null && now - this.#startedAt >= this.durationMs) this.#from = null;
  }

  /** The play area went away (a new game, an empty row): nothing to slide from. */
  reset(): void {
    this.#lastDrawn.clear();
    this.#from = null;
  }
}
