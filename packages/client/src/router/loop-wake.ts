/**
 * Wakes a sleeping loop (`loop-sleep.ts`) from code that has news with no input event behind it: a popup that queues itself
 * after an async read (the achievement popup, `scenes/achievement-toast.ts`). The router binds it once
 * (`install-router.ts`); before then, or with the sleep off, it does nothing.
 */
let wake: () => void = () => {};

/** Binds the wake (the sleep's `poke`); returns the way to unbind it. */
export function setLoopWake(next: () => void): () => void {
  wake = next;
  return () => {
    if (wake === next) wake = () => {};
  };
}

/** Wakes the loop if it sleeps, and starts its quiet time over. */
export function wakeLoop(): void {
  wake();
}
