/**
 * Readiness of a started screen. The router commits a route when `Systems.start` runs (`scene-bridge.ts`), which is before Phaser's
 * scene manager has run the scene's `init` / `create`: a screen that throws there, or whose asynchronous preload then fails, was
 * "committed" but never became usable. A transaction that hands a screen its data (a campaign deck edit) waits for this instead:
 * the bridge publishes the hand-off object here once the scene's `create` has returned (Phaser's CREATE event), and reports
 * a throw or a shutdown before that through `router.startFailed(key, data)`, correlated by the same object. No imports: both the
 * bridge and the waiters use it.
 */
type Listener = (data: object) => void;

const listeners = new Set<Listener>();
const unready = new Set<Listener>();
/** Starts whose screen is drawn by a Lit page that says itself when it is usable: the scene's `create` is not enough. */
const heldForPage = new WeakSet<object>();
/** Held starts whose page has answered, either way: a second answer (a later shutdown) changes nothing. */
const answered = new WeakSet<object>();

/** The scene that was started with `data` finished its `create`: it is usable. */
export function noteStartReady(data: object): void {
  for (const fn of [...listeners]) fn(data);
}

/** Hears every start that became ready; returns the unsubscribe. */
export function onStartReady(fn: Listener): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

/**
 * The scene started with `data` only hosts a page (the deck builder's `create` just publishes the hand-off): its readiness is
 * the page's to report (`pageReady` / `pageFailed`), so the bridge does not report it ready when `create` returns. Called by
 * the scene's `create`, before Phaser's CREATE event.
 */
export function holdReadyForPage(data: object): void {
  heldForPage.add(data);
}

/** True when the start that carries `data` waits for its page's own answer (`holdReadyForPage`). */
export function isReadyHeldForPage(data: object): boolean {
  return heldForPage.has(data);
}

/** The page drawn for the start that carries `data` finished initializing: the screen is usable. */
export function pageReady(data: object): void {
  if (!heldForPage.has(data) || answered.has(data)) return;
  answered.add(data);
  noteStartReady(data);
}

/** The page for the start that carries `data` failed to initialize, or its visit ended first: the start never became usable. */
export function pageFailed(data: object): void {
  if (!heldForPage.has(data) || answered.has(data)) return;
  answered.add(data);
  for (const fn of [...unready]) fn(data);
}

/** Hears every start whose page failed (`pageFailed`); returns the unsubscribe. */
export function onStartUnready(fn: Listener): () => void {
  unready.add(fn);
  return () => void unready.delete(fn);
}
