/**
 * Runs `work` and hands its answer to `onDone` (or its failure to `onError`) only while `signal` (the visit's: `CampaignHost.signal`)
 * has not aborted. Phaser reuses one scene object for every visit, so `sys.isActive()` is true again after a leave and reopen: an
 * answer from an older visit would pass it and act on the new one. A stale answer or failure does nothing; the returned promise always
 * settles and never rejects (a failure nobody can act on is not unhandled).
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
