/**
 * Lifetime for work a campaign scene starts and awaits (a save, a start, an archive). Phaser reuses one scene object for every visit,
 * so `sys.isActive()` is true again after a leave and reopen: an answer from an older visit would pass it and act on the new one. A
 * scene begins a visit in `create` (which ends the previous one) and ends it at shutdown; an operation captures the visit's signal
 * and its answer is dropped, never acted on, once that signal has aborted.
 */
export class VisitGuard {
  #controller = new AbortController();

  /** Starts a visit: whatever the last one still awaits is now stale. Returns the new visit's signal. */
  begin(): AbortSignal {
    this.#controller.abort();
    this.#controller = new AbortController();
    return this.#controller.signal;
  }

  /** Ends the visit (shutdown). */
  end(): void {
    this.#controller.abort();
  }

  /** The current visit's signal. */
  get signal(): AbortSignal {
    return this.#controller.signal;
  }
}

/**
 * Runs `work` and hands its answer to `onDone` (or its failure to `onError`) only while `signal` has not aborted. A stale answer
 * or failure does nothing; the returned promise always settles and never rejects (a failure nobody can act on is not unhandled).
 */
export async function guarded<T>(
  signal: AbortSignal,
  work: () => Promise<T>,
  handlers: { readonly onDone: (value: T) => void; readonly onError: (error: unknown) => void },
): Promise<void> {
  try {
    const value = await work();
    if (!signal.aborted) handlers.onDone(value);
  } catch (error) {
    if (!signal.aborted) handlers.onError(error);
  }
}
