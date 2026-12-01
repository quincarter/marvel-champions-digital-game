/**
 * Runs `onValue` with the promise's value only while the visit is alive, read right before the call; after the visit ends
 * neither callback runs, and a rejection is never left unhandled. The shape of `RouteVisit.then` (routing layer 1's owned
 * helpers), for code written before it lands; swap for `visit.then(promise, onValue, onError)` once it has.
 */
export function visitThen<T>(
  visit: { readonly alive: boolean },
  promise: Promise<T>,
  onValue: (value: T) => void,
  onError?: (error: unknown) => void,
): void {
  promise.then(
    (value) => {
      if (visit.alive) onValue(value);
    },
    (error: unknown) => {
      if (visit.alive) onError?.(error);
    },
  );
}
