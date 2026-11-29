/**
 * Waits until a page of custom elements has finished rendering: its own update, then its children's (which only exist, or
 * only changed, once their parent rendered), through open shadow roots, to any depth. A scene calls it after setting a
 * page's properties and before it reads the page's focus stops or rects (`dom/element-stops.ts`). This is the one
 * render-settle helper: it stops on a stable tree (a pass that finds no update in flight and no element it has not
 * already seen), so a deeply composed page settles in as many passes as it has levels, not a fixed four.
 *
 * It resolves true only for a tree that is stable. It never rejects, and it never waits forever: every way it can fail to
 * settle resolves false, and the caller must not wire the page as if it had settled.
 *
 * - **Cancellation.** `isCurrent` is the scene's lifecycle guard (its draw generation, its alive flag), `signal` its
 *   `AbortSignal`. Both are watched while an update is awaited, not only between passes: a child whose `updateComplete`
 *   never resolves (not yet connected, an overridden update) is let go as soon as the guard fails or the signal aborts.
 * - **Timeout.** `timeoutMs` (default 5 s) bounds the whole wait; the tree is reported as not settled.
 * - **Errors.** An element whose update rejects is reported to `onError` (default: `console.error`), once, and the wait
 *   resolves false. A timeout is reported the same way. Plain cancellation is not an error and is not reported.
 */
const MAX_PASSES = 64;
const DEFAULT_TIMEOUT_MS = 5000;
/** How often the guard is read while an update is awaited. */
const GUARD_POLL_MS = 25;

interface Updating extends Element {
  readonly updateComplete: Promise<unknown>;
  readonly isUpdatePending?: boolean;
}

const isUpdating = (element: Element): element is Updating =>
  "updateComplete" in element && (element as { updateComplete?: unknown }).updateComplete instanceof Promise;

/** Every element under (and including) `root` that renders through Lit, shadow roots included. */
function updatingUnder(root: ParentNode): Updating[] {
  const found: Updating[] = [];
  const visit = (node: ParentNode): void => {
    for (const element of node.querySelectorAll("*")) {
      if (isUpdating(element)) found.push(element);
      if (element.shadowRoot) visit(element.shadowRoot);
    }
  };
  if (root instanceof Element) {
    if (isUpdating(root)) found.push(root);
    if (root.shadowRoot) visit(root.shadowRoot);
  }
  visit(root);
  return found;
}

export interface SettleOptions {
  /** The scene's `AbortSignal`: aborting ends the wait, even one stuck on an update that never resolves. */
  readonly signal?: AbortSignal;
  /** The longest to wait for the whole tree (default 5000). */
  readonly timeoutMs?: number;
  /** Hears an update that rejected, or the timeout (default: `console.error`). */
  readonly onError?: (error: unknown) => void;
}

/** What ended an await early. */
type Stop = { readonly kind: "cancelled" } | { readonly kind: "timeout" };

/**
 * Resolves true once the tree under `root` is stable (and `isCurrent`, if given, still holds); false when `isCurrent` stopped
 * holding, the signal aborted, the timeout passed, an update rejected, or the pass budget ran out with the tree still updating.
 */
export async function settleElements(
  root: ParentNode,
  isCurrent: () => boolean = () => true,
  options: SettleOptions = {},
): Promise<boolean> {
  const {
    signal,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    onError = (error) => console.error("settleElements:", error),
  } = options;
  let cleanup: Array<() => void> = [];
  let stopNow: (stop: Stop) => void = () => undefined;
  /** Resolves when the wait must end early; one promise for the whole run. */
  const stopped = new Promise<Stop>((resolve) => {
    stopNow = resolve;
    const cancelled = (): void => resolve({ kind: "cancelled" });
    if (signal) {
      if (signal.aborted) cancelled();
      signal.addEventListener("abort", cancelled, { once: true });
      cleanup.push(() => signal.removeEventListener("abort", cancelled));
    }
    const timer = setTimeout(() => resolve({ kind: "timeout" }), timeoutMs);
    cleanup.push(() => clearTimeout(timer));
    // `isCurrent` is a plain function: read it on a short interval so a guard that fails while an update hangs is noticed.
    const poll = setInterval(() => {
      if (!isCurrent()) cancelled();
    }, GUARD_POLL_MS);
    cleanup.push(() => clearInterval(poll));
  });
  try {
    let seen = new Set<Updating>();
    for (let pass = 0; pass < MAX_PASSES; pass++) {
      if (!isCurrent() || signal?.aborted) return false;
      const now = updatingUnder(root);
      const fresh = now.filter((element) => !seen.has(element));
      const pending = now.filter((element) => element.isUpdatePending);
      if (fresh.length === 0 && pending.length === 0 && pass > 0) return true;
      seen = new Set(now);
      const results = await Promise.race([Promise.allSettled(now.map((element) => element.updateComplete)), stopped]);
      if (!Array.isArray(results)) {
        if ((results as Stop).kind === "timeout") onError(new Error(`the page did not settle within ${timeoutMs} ms`));
        return false;
      }
      const failed = results.find((result): result is PromiseRejectedResult => result.status === "rejected");
      if (failed) {
        onError(failed.reason);
        return false;
      }
    }
    // The budget ran out with the tree still updating (an element that asks for another update every time it renders): not
    // stable, so not a success. The caller must not read focus stops or rects from it as if it were.
    return false;
  } finally {
    for (const undo of cleanup) undo();
    cleanup = [];
    stopNow({ kind: "cancelled" });
  }
}
