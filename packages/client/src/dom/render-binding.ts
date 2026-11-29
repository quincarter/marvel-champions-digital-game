/**
 * The one "after the page has rendered" lifecycle for a scene (the lobby and Play online use it): run a piece of post-render
 * work (read the stops, restore a scroll, move the focus) only when the page really settled, and only for the latest request
 * on its channel.
 *
 * `after(channel, root, work)` waits for `settleElements`, and calls `work` only when that resolved true (a timeout, a
 * rejected update, a cancelled wait or an unstable tree never reaches it), the scene is still alive, no newer `after` on the
 * same channel has been asked for (a rapid second tab switch supersedes the first), and the caller's own `isCurrent` (the
 * mounted page is still this one, the tab is still the one asked for) holds. Superseding or `cancel()` aborts the wait, so a
 * child that never finishes updating does not hold a stale request open. A channel is independent of the others: a redraw's
 * stops and a tab's scroll restore do not cancel each other.
 */
import { settleElements, type SettleOptions } from "./element-settle.js";

export interface RenderBindingOptions {
  /** The scene's alive flag: false skips every pending request. */
  readonly alive: () => boolean;
  /** Forwarded to `settleElements` (a rejected update, a timeout). */
  readonly onError?: SettleOptions["onError"];
  /** Forwarded to `settleElements` (default 5 s). */
  readonly timeoutMs?: number;
}

export class RenderBinding {
  readonly #options: RenderBindingOptions;
  readonly #generation = new Map<string, number>();
  readonly #aborts = new Map<string, AbortController>();

  constructor(options: RenderBindingOptions) {
    this.#options = options;
  }

  /** Runs `work` once `root` has settled, if this is still the latest request on `channel`. Resolves whether it ran. */
  async after(
    channel: string,
    root: ParentNode,
    work: () => void,
    isCurrent: () => boolean = () => true,
  ): Promise<boolean> {
    const generation = (this.#generation.get(channel) ?? 0) + 1;
    this.#generation.set(channel, generation);
    this.#aborts.get(channel)?.abort();
    const abort = new AbortController();
    this.#aborts.set(channel, abort);
    const current = (): boolean => this.#options.alive() && this.#generation.get(channel) === generation && isCurrent();
    const settled = await settleElements(root, current, {
      signal: abort.signal,
      ...(this.#options.onError ? { onError: this.#options.onError } : {}),
      ...(this.#options.timeoutMs !== undefined ? { timeoutMs: this.#options.timeoutMs } : {}),
    });
    if (this.#aborts.get(channel) === abort) this.#aborts.delete(channel);
    if (!settled || !current()) return false;
    work();
    return true;
  }

  /** Drops every pending request (the scene's teardown). A later `after` works again, so a re-created scene can reuse it. */
  cancel(): void {
    for (const abort of this.#aborts.values()) abort.abort();
    this.#aborts.clear();
    for (const channel of this.#generation.keys())
      this.#generation.set(channel, (this.#generation.get(channel) ?? 0) + 1);
  }
}
