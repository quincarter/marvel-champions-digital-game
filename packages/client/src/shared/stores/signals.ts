/**
 * The app's signals, in one place (layer 2 of the Lit routing rewrite). Standard TC39 signals through `signal-polyfill`,
 * the same ones `@lit-labs/signals` renders from: a store holds `state` signals, a page reads them (and any `computed`
 * built from them) inside a `SignalWatcher` element's update and re-renders when one changes.
 *
 * `watch` is for code that is not a Lit element (a Phaser scene host until its page is routed): it runs a read, and calls
 * `onChange` once per batch of changes to what that read touched.
 */
import { Signal } from "signal-polyfill";

export { Signal };

/** A signal that holds a value. */
export const state = <T>(initial: T): Signal.State<T> => new Signal.State(initial);

/** A signal derived from others, recomputed only when they change. */
export const computed = <T>(derive: () => T): Signal.Computed<T> => new Signal.Computed(derive);

/**
 * Reads `read` (a function that touches signals) and calls `onChange` after any of them changes, once per microtask however
 * many changed, never during the write itself. `onChange` runs outside tracking, so it may read or write signals. Returns
 * the way to stop; after it nothing is called.
 */
export function watch(read: () => unknown, onChange: () => void): () => void {
  const reader = new Signal.Computed(() => read());
  let stopped = false;
  let queued = false;
  const watcher = new Signal.subtle.Watcher(() => {
    // The notify callback must not read or write a signal: hand off.
    if (stopped || queued) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      if (stopped) return;
      // Pending computeds are read again to re-arm the watcher before the callback runs.
      for (const pending of watcher.getPending()) pending.get();
      watcher.watch();
      onChange();
    });
  });
  watcher.watch(reader);
  reader.get();
  return () => {
    stopped = true;
    watcher.unwatch(reader);
  };
}
