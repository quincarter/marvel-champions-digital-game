/**
 * Runs `work` and hands its answer to `onDone` (or its failure to `onError`) only while `signal` (the visit's: `CampaignHost.signal`)
 * has not aborted. Phaser reuses one scene object for every visit, so `sys.isActive()` is true again after a leave and reopen: an
 * answer from an older visit would pass it and act on the new one.
 *
 * - A visit that is already over never starts `work`.
 * - Only `work` failing is a failure: a handler that throws is a bug in the screen, reported through `onHandlerError` (default
 *   `console.error`) and never turned into an `onError` call (a write that committed must not be offered again as failed).
 * - A stale answer or failure does nothing. The returned promise always settles and never rejects.
 */
export async function guarded<T>(
  signal: AbortSignal,
  work: () => Promise<T>,
  handlers: {
    readonly onDone: (value: T) => void;
    readonly onError: (error: unknown) => void;
    /** Hears an error a handler threw. */
    readonly onHandlerError?: (error: unknown) => void;
  },
): Promise<void> {
  if (signal.aborted) return;
  const report = handlers.onHandlerError ?? ((error: unknown) => console.error("campaign handler failed", error));
  const run = <V>(handler: (value: V) => void, value: V): void => {
    try {
      handler(value);
    } catch (error) {
      try {
        report(error);
      } catch {
        // Reporting the handler's error must not reject either.
      }
    }
  };
  let value: T;
  try {
    value = await work();
  } catch (error) {
    if (!signal.aborted) run(handlers.onError, error);
    return;
  }
  if (!signal.aborted) run(handlers.onDone, value);
}
