import { settleElements, type SettleOptions } from "./element-settle.js";

/**
 * # Scene render turns
 * The one lifecycle a scene's panel render goes through: set the page's properties, wait for the tree to settle, then wire
 * what reads the drawn page (the route's stops, picture leases, the hover). A scene made each of those waits by hand, and
 * each forgot a case: a settle that failed was wired as if it had settled, an obsolete wait ran to its timeout, and a render
 * that was superseded or closed still finished.
 *
 * `render(page, done)` starts a turn. It ends the previous turn (its wait is aborted, not left to time out), and calls
 * `done` only when the page settled and the turn is still the latest and the scene still alive. `guard(fn)` gives a later
 * step (a focus after a render) the same rule: it runs `fn` only if the turn it was asked in is current and settled.
 * `close()` ends the current turn and any later one; call it from the scene's shutdown.
 *
 *   #turns = new SceneRender(() => this.#alive);
 *   this.#turns.render(page, () => this.#wire(model));
 *   // on shutdown: this.#turns.close();
 */
export class SceneRender {
  readonly #alive: () => boolean;
  readonly #options: Omit<SettleOptions, "signal">;
  #generation = 0;
  #abort: AbortController | null = null;
  #closed = false;

  constructor(alive: () => boolean = () => true, options: Omit<SettleOptions, "signal"> = {}) {
    this.#alive = alive;
    this.#options = options;
  }

  /** Whether `turn` (a number `render` returned) is still the latest turn of a scene that is still open. */
  current(turn: number): boolean {
    return !this.#closed && turn === this.#generation && this.#alive();
  }

  /**
   * Ends the turn in flight and starts a new one: awaits the page's settle, then calls `done` if it succeeded and is current.
   * `failed` is called instead when this turn is still the latest but the page did not settle (a timeout, an update that
   * rejected), for a scene that holds a flag while it waits. A superseded or closed turn calls neither.
   */
  render(page: ParentNode, done: () => void, failed?: () => void): number {
    this.#abort?.abort();
    const turn = ++this.#generation;
    if (this.#closed) return turn;
    const abort = new AbortController();
    this.#abort = abort;
    void settleElements(page, () => this.current(turn), { ...this.#options, signal: abort.signal }).then((settled) => {
      if (this.#abort === abort) this.#abort = null;
      if (!this.current(turn)) return;
      if (settled) done();
      else failed?.();
    });
    return turn;
  }

  /** Waits for the page the way `render` does, then runs `fn`: only for a settled page, on the latest turn, while open. */
  async after(page: ParentNode, fn: () => void): Promise<boolean> {
    const turn = this.#generation;
    const settled = await settleElements(page, () => this.current(turn), this.#options);
    if (!settled || !this.current(turn)) return false;
    fn();
    return true;
  }

  /** The scene is shutting down: the wait in flight ends and nothing more runs. Safe to call twice. */
  close(): void {
    this.#closed = true;
    this.#generation += 1;
    this.#abort?.abort();
    this.#abort = null;
  }

  /** The scene came back (a scene object is reused across starts). */
  reopen(): void {
    this.#closed = false;
  }
}
