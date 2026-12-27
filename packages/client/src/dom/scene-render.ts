import { settleElements, type SettleOptions } from "./element-settle.js";

export interface SceneRenderOptions extends Omit<SettleOptions, "signal"> {
  /**
   * Hears a wiring callback (`done`, `failed`, an `after` step) that threw; distinct from a settle failure (`onError`).
   * Default: `console.error`.
   */
  readonly onWiringError?: (error: unknown) => void;
}

/**
 * # Scene render turns
 * The one lifecycle a scene's panel render goes through: set the page's properties, wait for the tree to settle, then wire
 * what reads the drawn page (the route's stops, picture leases, the hover). A scene made each of those waits by hand, and
 * each forgot a case: a settle that failed was wired as if it had settled, an obsolete wait ran to its timeout, and a render
 * that was superseded or closed still finished.
 *
 * `render(page, done)` starts a turn. It ends the previous turn (its wait is aborted, not left to time out), and calls
 * `done` only when the page settled and the turn is still the latest and the scene still alive. `after(page, fn)` gives a
 * later step (a focus after a render) the same rule: it runs `fn` only if the turn it was asked in is current and settled.
 * `next(fn)` is for a request that must outlive its own turn (put the ring on the row a search result opened): it is
 * kept through turns that are overtaken and runs once, after the `done` of the next one that settles.
 * `close()` ends the current turn and any later one; call it from the scene's shutdown.
 *
 * Each turn has one lifetime signal, shared by its `render` wait and every `after` asked during it: it aborts when a newer
 * turn replaces it and on `close()`, so no wait of a finished turn is left to run to its timeout.
 *
 * A wiring callback that throws is reported to `onWiringError` (default `console.error`) and never becomes an unhandled
 * rejection, so a scene need not catch its own callbacks.
 *
 *   #turns = new SceneRender(() => this.#alive);
 *   this.#turns.render(page, () => this.#wire(model));
 *   // on shutdown: this.#turns.close();
 */
export class SceneRender {
  readonly #alive: () => boolean;
  readonly #options: Omit<SettleOptions, "signal">;
  readonly #onWiringError: (error: unknown) => void;
  #generation = 0;
  /** The current turn's lifetime: aborted when a newer turn starts and on close. */
  #life = new AbortController();
  #closed = false;
  #next: (() => void) | null = null;

  constructor(alive: () => boolean = () => true, options: SceneRenderOptions = {}) {
    const { onWiringError, ...settle } = options;
    this.#alive = alive;
    this.#options = settle;
    this.#onWiringError = onWiringError ?? ((error) => console.error("SceneRender wiring:", error));
  }

  /** Whether `turn` (a number `render` returned) is still the latest turn of a scene that is still open. */
  current(turn: number): boolean {
    return !this.#closed && turn === this.#generation && this.#alive();
  }

  /** Runs a wiring callback; a throw is reported, not left to reject a detached promise. Returns whether it completed. */
  #run(fn: () => void): boolean {
    try {
      fn();
      return true;
    } catch (error) {
      try {
        this.#onWiringError(error);
      } catch {
        // The policy itself must not throw out of a detached promise.
      }
      return false;
    }
  }

  /**
   * Runs `fn` once, after the next turn that settles, however many are overtaken first. The latest request replaces an
   * earlier one and `null` drops it; so do a turn that failed to settle, `cancel()` and `close()`, so it never runs on
   * a later, unrelated render.
   */
  next(fn: (() => void) | null): void {
    this.#next = this.#closed ? null : fn;
  }

  /**
   * Ends the turn in flight and starts a new one: awaits the page's settle, then calls `done` if it succeeded and is current.
   * `failed` is called instead when this turn is still the latest but the page did not settle (a timeout, an update that
   * rejected), for a scene that holds a flag while it waits. A superseded or closed turn calls neither.
   */
  render(page: ParentNode, done: () => void, failed?: () => void): number {
    this.#life.abort();
    this.#life = new AbortController();
    const turn = ++this.#generation;
    if (this.#closed) {
      this.#life.abort();
      return turn;
    }
    const signal = this.#life.signal;
    void settleElements(page, () => this.current(turn), { ...this.#options, signal }).then((settled) => {
      if (!this.current(turn)) return;
      const next = this.#next;
      this.#next = null;
      if (settled) {
        this.#run(done);
        if (next) this.#run(next);
      } else if (failed) this.#run(failed);
    });
    return turn;
  }

  /**
   * Waits for the page the way `render` does, on the current turn's lifetime, then runs `fn`: only for a settled page, on
   * the latest turn, while open. A newer turn or `close()` ends the wait at once.
   */
  async after(page: ParentNode, fn: () => void): Promise<boolean> {
    const turn = this.#generation;
    const settled = await settleElements(page, () => this.current(turn), {
      ...this.#options,
      signal: this.#life.signal,
    });
    if (!settled || !this.current(turn)) return false;
    return this.#run(fn);
  }

  /**
   * Ends the turn in flight without starting one (the page was taken down, not replaced): its `render` and any `after` wait end
   * and run nothing. Later turns still work.
   */
  cancel(): void {
    this.#next = null;
    this.#generation += 1;
    this.#life.abort();
    this.#life = new AbortController();
  }

  /** The scene is shutting down: the wait in flight ends and nothing more runs. Safe to call twice. */
  close(): void {
    this.#closed = true;
    this.#next = null;
    this.#generation += 1;
    this.#life.abort();
  }

  /** The scene came back (a scene object is reused across starts). */
  reopen(): void {
    if (this.#closed) this.#life = new AbortController();
    this.#closed = false;
  }
}
