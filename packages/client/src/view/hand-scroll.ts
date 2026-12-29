/**
 * The small-screen hand's scroll state.
 *
 * That hand always shows every card at full size and scrolls. It used to
 * collapse the overflow to spines behind a "Fan out"/"Collapse" pill; reported
 * from play on a phone (2026-09-21), the collapsed row was never the one anyone
 * wanted, so the pill and the mode are gone.
 *
 * Pulled out of `scenes/board/hand.ts` on its own: that file imports Phaser and
 * the widget/theme layer at module scope, so nothing defined inside it can be
 * unit tested without a canvas. Nothing here imports Phaser.
 */

import { Momentum } from "./drag-gesture.js";
import type { Rect } from "./layout.js";

/** What a card in the row hands its tap target, so a sideways drag on it scrolls the row and a flick coasts. */
export interface RowDrag {
  onDrag(deltaX: number): void;
  onDragEnd(velocityPxPerMs: number): void;
  /** A press landed on the row. Stops a flick still carrying it, and is true when it was: that press picks no card. */
  onPress(): boolean;
}

/** Slower than this (px/ms) a coasting row looks still, and a press on a card in it means the card. */
const CATCH_SPEED = 0.1;

/** How long a glide to a card takes (`glideIntoView`). */
export const GLIDE_MS = 220;

/**
 * The small-screen hand's horizontal scroll.
 *
 * `cardRow`'s own output never shrinks or shifts for the scroll; the draw
 * subtracts `scrollX` from every slot's `x`, the same separation the phone tabs
 * keep between "what the layout computed" and "what the player is currently
 * looking at."
 */
export class HandScroll {
  readonly #redraw: () => void;
  /**
   * Moves what the last draw put on screen to a new `scrollX`, without redrawing. Set by a draw that built the row
   * as one translatable strip (`attach`). A board redraw rebuilds every `Text` on the table, each a canvas and a
   * texture upload; at one redraw per pointer move a drag froze a phone for the length of the gesture.
   */
  #apply: ((scrollX: number) => void) | null = null;
  /** In unscrolled-layout pixels — how far the row has been dragged or scrolled left. */
  #scrollX = 0;
  /** This draw's ceiling for `#scrollX`, re-measured by `drawHand` every draw. */
  #maxScroll = 0;
  /** The hand's own content rect, unscrolled — where a wheel gesture has to land to scroll it. */
  #contentRect: Rect | null = null;
  /** The coast after a flick. Lives here, not in a draw, so it survives whatever redraws happen under it. */
  readonly #momentum = new Momentum();
  readonly #linked: HandScroll[] = [];
  /** A glide on its way (`glideIntoView`); it outlives redraws, as the coast does. */
  #glide: { readonly from: number; readonly to: number; elapsed: number } | null = null;

  /**
   * The row under a finger: the content follows the pointer (so the scroll moves the other way), a new drag catches
   * a coasting row, and a flick hands its speed to the momentum.
   */
  readonly drag: RowDrag = {
    onDrag: (deltaX) => {
      this.#momentum.stop();
      this.scrollBy(-deltaX);
    },
    onDragEnd: (velocityPxPerMs) => this.#momentum.start(-velocityPxPerMs),
    onPress: () => {
      const moving = this.#momentum.speed > CATCH_SPEED;
      this.#momentum.stop();
      return moving;
    },
  };

  /** With `wheelWithinX`, a wheel gesture only scrolls the row while the pointer is between its left and right edges too. */
  readonly #wheelWithinX: boolean;

  constructor(redraw: () => void, options: { readonly wheelWithinX?: boolean } = {}) {
    this.#redraw = redraw;
    this.#wheelWithinX = options.wheelWithinX ?? false;
  }

  get scrollX(): number {
    return this.#scrollX;
  }

  /** Whether this row, or a row linked to it, has anywhere to scroll. */
  get canScroll(): boolean {
    return this.#maxScroll > 0 || this.#linked.some((row) => row.canScroll);
  }

  /** Whether this row itself, whatever is linked to it, runs past its window. */
  get overflows(): boolean {
    return this.#maxScroll > 0;
  }

  /**
   * A second row lying in the same zone, which the right stick scrolls along with this one. Each row takes its own wheel
   * and coasts by itself.
   */
  link(row: HandScroll): void {
    this.#linked.push(row);
  }

  /** Whether a flick is still carrying the row. */
  get coasting(): boolean {
    return this.#momentum.active;
  }

  /** The row as last measured, unscrolled; null once a draw left it off the table (`release`). */
  get area(): Rect | null {
    return this.#contentRect;
  }

  /** How far this draw's row can scroll: 0 when every card is on screen. */
  get maxScroll(): number {
    return this.#maxScroll;
  }

  /** Records this draw's row, clamping the scroll to what now fits. Forgets the last draw's strip: it is gone. */
  measure(content: Rect, rowRight: number): void {
    this.#apply = null;
    this.#maxScroll = Math.max(0, rowRight - (content.x + content.width));
    if (this.#glide) {
      const to = Math.min(this.#glide.to, this.#maxScroll);
      this.#glide = this.#maxScroll > 0 ? { ...this.#glide, to } : null;
    }
    this.#scrollX = this.#maxScroll > 0 ? Math.min(this.#scrollX, this.#maxScroll) : 0;
    this.#contentRect = content;
  }

  /** The right stick: `scrollBy`, after ending any flick still carrying the row, as a wheel gesture does. */
  padScroll(delta: number): void {
    for (const row of this.#linked) row.padScroll(delta);
    this.padScrollAlone(delta);
  }

  /** `padScroll` for this row and none linked to it: the stick moving the one row focus is in. */
  padScrollAlone(delta: number): void {
    this.#momentum.stop();
    this.scrollBy(delta);
  }

  /**
   * Moves the scroll by a pixel delta (positive reveals more to the right), clamped to what the last draw measured. It
   * ends a glide: the player's own scroll wins.
   */
  scrollBy(delta: number): void {
    this.#glide = null;
    this.#move(delta);
  }

  #move(delta: number): void {
    if (this.#maxScroll <= 0) return;
    const next = Math.min(this.#maxScroll, Math.max(0, this.#scrollX + delta));
    if (next === this.#scrollX) return;
    this.#scrollX = next;
    if (this.#apply) this.#apply(next);
    else this.#redraw();
  }

  /** Once per frame (`Scene#update`): carries a glide or a flick on, and stops a flick dead at either end of the row. */
  tick(deltaMs: number): void {
    const glide = this.#glide;
    if (glide) {
      glide.elapsed += deltaMs;
      const left = 1 - Math.min(1, glide.elapsed / GLIDE_MS);
      if (left === 0) this.#glide = null;
      // Eased out: quick off the mark, settling onto the card.
      this.#move(glide.to - (glide.to - glide.from) * left ** 3 - this.#scrollX);
      return;
    }
    if (!this.#momentum.active) return;
    const delta = this.#momentum.tick(deltaMs);
    if (delta === 0) return;
    const before = this.#scrollX;
    this.scrollBy(delta);
    if (this.#scrollX === before) this.#momentum.stop();
  }

  /**
   * The row was not drawn this time (its tab is hidden, or it emptied): stops a coasting flick and forgets the last
   * draw's strip, so nothing scrolls, or moves objects a redraw destroyed, until the row is measured again. The
   * scroll position stays for when the row comes back (`measure` clamps it).
   */
  release(): void {
    this.#momentum.stop();
    this.#glide = null;
    this.#apply = null;
    this.#maxScroll = 0;
    this.#contentRect = null;
  }

  /** After `measure`: this draw's row can follow the scroll by itself, so a scroll no longer needs a redraw. */
  attach(apply: (scrollX: number) => void): void {
    this.#apply = apply;
  }

  /**
   * A wheel or trackpad gesture over the hand's own rect scrolls it
   * horizontally. A small screen's hand is the only one that ever needs
   * scrolling, so this is a no-op everywhere else.
   */
  onWheel(
    pointer: { readonly x?: number; readonly y: number },
    _objects: unknown,
    deltaX: number,
    deltaY: number,
  ): void {
    const rect = this.#contentRect;
    if (!rect || this.#maxScroll <= 0) return;
    if (pointer.y < rect.y || pointer.y > rect.y + rect.height) return;
    // A row with other zones beside it (the play area, between the identity and the other heroes).
    if (this.#wheelWithinX && (pointer.x === undefined || pointer.x < rect.x || pointer.x > rect.x + rect.width))
      return;
    this.#momentum.stop();
    // A vertical mouse wheel is still "scroll the hand" here — there is
    // nothing in this rect to scroll vertically, and a trackpad's horizontal
    // deltaX takes priority when a gesture actually has one. Positive scrolls
    // right (reveals more of the hand), matching a page's own vertical wheel.
    this.scrollBy(deltaX !== 0 ? deltaX : deltaY);
  }

  /**
   * Scrolls just far enough that `drawn` — a slot as it was last drawn, scroll already subtracted — sits wholly
   * inside the row's content rect: keyboard/pad focus moving onto a card that is off the edge of the strip
   * (`scenes/setup-deal.ts#onIntent`) brings it on screen rather than ringing a card the player can't see. A slot
   * already fully visible, or wider than the viewport, leaves the scroll where it is.
   */
  scrollIntoView(drawn: Rect): void {
    const delta = this.#deltaToShow(drawn);
    if (delta !== 0) this.scrollBy(delta);
  }

  /**
   * `scrollIntoView` over `GLIDE_MS` instead of at once. A slot already in view starts nothing; `instant` (reduced
   * motion) jumps.
   */
  glideIntoView(drawn: Rect, instant = false): void {
    this.#momentum.stop();
    this.#glide = null;
    const to = Math.min(this.#maxScroll, Math.max(0, this.#scrollX + this.#deltaToShow(drawn)));
    if (to === this.#scrollX) return;
    if (instant) this.scrollBy(to - this.#scrollX);
    else this.#glide = { from: this.#scrollX, to, elapsed: 0 };
  }

  /** How far the scroll has to move for `drawn` to sit wholly in the row; 0 for one in view or wider than the row. */
  #deltaToShow(drawn: Rect): number {
    const rect = this.#contentRect;
    if (!rect || this.#maxScroll <= 0) return 0;
    const right = rect.x + rect.width;
    if (drawn.x < rect.x) return drawn.x - rect.x;
    if (drawn.x + drawn.width > right && drawn.width <= rect.width) return drawn.x + drawn.width - right;
    return 0;
  }

  /**
   * During a draw, after `measure` and before `attach`: moves the scroll just far enough that `slot` (as laid out,
   * no scroll subtracted) sits wholly inside the row. Nothing is redrawn: the draw in progress reads `scrollX` next.
   */
  reveal(slot: Rect): void {
    const rect = this.#contentRect;
    if (!rect || this.#maxScroll <= 0) return;
    // A glide that will end with the slot in view is left to finish: the draw that focuses its card must not jump.
    if (this.#glide) {
      const x = slot.x - this.#glide.to;
      if (x >= rect.x - 0.5 && x + slot.width <= rect.x + rect.width + 0.5) return;
      this.#glide = null;
    }
    const next = this.#scrollX + this.#deltaToShow({ ...slot, x: slot.x - this.#scrollX });
    this.#scrollX = Math.min(this.#maxScroll, Math.max(0, next));
  }
}
