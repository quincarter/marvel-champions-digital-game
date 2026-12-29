/**
 * The first player token on the table: always on the first player's identity card (its top left corner, like the
 * physical token set down on it), and flown to the next first player when it passes (`view/first-player-token-motion.ts`).
 *
 * Every Board draw clears the display list (`motion.ts`'s own file comment), so the flight is kept as data with a
 * start time and each draw re-creates the token partway along. While something covers the table (the villain phase
 * walkthrough, the round debrief) the token waits on the seat it was on, so the pass is seen when the table is.
 */
import type Phaser from "phaser";
import type { PlayerId } from "@mc/engine";
import { appSession } from "../../session.js";
import {
  FirstPlayerTokenView,
  ensureFirstPlayerTokenTexture,
  flyFirstPlayerToken,
} from "../../ui/first-player-token.js";
import type { FirstPlayerTokenMotion } from "../../settings.js";
import { effectiveTokenMotion, tokenMotionDurationMs, type Point } from "../../view/first-player-token-motion.js";
import { clampedProgress } from "../../view/motion-math.js";
import type { Rect } from "../../view/layout.js";
import { boardTokenSize, boardTokenSpot } from "../../view/token-spot.js";

export { boardTokenSize, boardTokenSpot };

/** Above the table's panels and the hand, under the phase band (1150) and anything an overlay scene draws. */
const TOKEN_DEPTH = 900;

interface Flight {
  readonly from: Point;
  readonly to: PlayerId;
  readonly style: FirstPlayerTokenMotion;
  readonly startMs: number;
}

export class BoardFirstPlayerToken {
  /** The seat the token rests on (or last rested on, mid-flight), and where it was drawn for it. */
  #holder: PlayerId | null = null;
  #lastSpot: Point | null = null;
  #flight: Flight | null = null;
  #view: FirstPlayerTokenView | null = null;

  /** Dev e2e hook: who holds the token, where it is flying, and where it is drawn right now. */
  debugState(): {
    holder: PlayerId | null;
    flyingTo: PlayerId | null;
    x: number;
    y: number;
    /** The token and its shadow, each on the screen or left out. */
    shown: { readonly token: boolean; readonly shadow: boolean };
  } | null {
    if (!this.#view?.active) return null;
    const { body, shadow } = this.#view;
    const shown = { token: body.visible, shadow: shadow.visible };
    return { holder: this.#holder, flyingTo: this.#flight?.to ?? null, x: body.x, y: body.y, shown };
  }

  /** True while a pass to `firstPlayerId` waits for the table to come back into view. */
  waiting(firstPlayerId: PlayerId): boolean {
    return this.#holder !== null && this.#holder !== firstPlayerId && this.#flight === null;
  }

  reset(): void {
    this.#holder = null;
    this.#lastSpot = null;
    this.#flight = null;
  }

  /**
   * Draws the token for `firstPlayerId`. `anchorOf` is where a seat's identity card is on this frame (null when it
   * isn't drawn, as on a phone tab that hides it); `fallback` is where the token goes when its seat has no card on
   * screen, so it is never off the table. A token at rest under one of `asking` (a question over the table, and the hand
   * that answers it) is left out, shadow and all, until the question goes: it would lie on the answers.
   */
  draw(
    scene: Phaser.Scene,
    firstPlayerId: PlayerId,
    anchorOf: (playerId: PlayerId) => Rect | null,
    fallback: Rect,
    covered: boolean,
    asking: readonly Rect[] = [],
  ): void {
    ensureFirstPlayerTokenTexture(scene);
    const now = scene.time.now;
    const spotOf = (playerId: PlayerId): { readonly at: Point; readonly size: number } => {
      const anchor = anchorOf(playerId);
      if (anchor) {
        const size = boardTokenSize(anchor);
        return { at: boardTokenSpot(anchor, size), size };
      }
      const size = Math.round(Math.min(40, Math.max(28, fallback.height - 6)));
      return { at: { x: fallback.x + fallback.width / 2, y: fallback.y + fallback.height / 2 }, size };
    };

    if (this.#holder === null) this.#holder = firstPlayerId;
    // A pass starts its flight only once the table is in view, from wherever the token was last drawn.
    if (this.#holder !== firstPlayerId && !covered && this.#flight?.to !== firstPlayerId) {
      const from = this.#lastSpot ?? spotOf(this.#holder).at;
      this.#flight = { from, to: firstPlayerId, style: effectiveTokenMotion(appSession().settings), startMs: now };
    }
    const resting = this.#flight ? this.#flight.to : this.#holder;
    const target = spotOf(covered && !this.#flight ? this.#holder : resting);

    const view = new FirstPlayerTokenView(scene, target.at, target.size).setDepth(TOKEN_DEPTH);
    this.#view = view;
    const flight = this.#flight;
    const half = target.size / 2;
    const { x, y } = target.at;
    const covers = asking.some(
      (r) => x + half > r.x && x - half < r.x + r.width && y + half > r.y && y - half < r.y + r.height,
    );
    if (!flight) {
      this.#lastSpot = target.at;
      view.setVisible(!covers);
      return;
    }
    const durationMs = tokenMotionDurationMs(flight.style, flight.from, target.at);
    const progress = clampedProgress(now - flight.startMs, durationMs);
    const land = (): void => {
      if (this.#flight !== flight) return;
      this.#flight = null;
      this.#holder = flight.to;
      this.#lastSpot = target.at;
      view.setVisible(!covers);
    };
    flyFirstPlayerToken(scene, view, flight.from, target.at, flight.style, { startProgress: progress, onLanded: land });
  }
}
