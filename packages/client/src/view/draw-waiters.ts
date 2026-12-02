/**
 * A routed page's "after the next draw" waits (Choose a scenario, Take your seats): a move asked for after a change waits
 * for the draw that shows it, so it lands on the stops that draw has. Every wait settles: `true` once the draw has
 * settled while the page's visit is alive, `false` once the visit has ended (left, or restarted) before that, so a
 * continuation never hangs past its visit and checks the outcome before it moves focus.
 */

/** Resolves `true` once the next draw has settled, or `false` once the page has gone before that. */
export type AfterDraw = () => Promise<boolean>;

export class DrawWaiters {
  #waiting: ((drawn: boolean) => void)[] = [];

  /** A wait for the next draw, owned by the visit `alive` reads: false at once when that visit has already ended. */
  next(alive: () => boolean): Promise<boolean> {
    if (!alive()) return Promise.resolve(false);
    return new Promise((resolve) => this.#waiting.push((drawn) => resolve(drawn && alive())));
  }

  /** A draw has settled: every wait resolves (true while its visit is alive). */
  drawn(): void {
    for (const settle of this.#waiting.splice(0)) settle(true);
  }

  /** The page's visit ended: every wait resolves false. */
  gone(): void {
    for (const settle of this.#waiting.splice(0)) settle(false);
  }
}
