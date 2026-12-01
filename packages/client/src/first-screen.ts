/**
 * Runs the app-wide startup work (idle scene preload, stats backfill, global uploads...) once, when the first usable screen
 * is up: Title's first create, or the first routed screen a cold load of an address such as `/decks` opens in its place
 * (`router/app-router.ts#takeColdStart`). Title is not the only way in, so startup cannot hang on Title alone.
 *
 * Pure: the three event sources are passed in (`main.ts` wires them to Phaser and the router), so the rule is tested
 * without a game. Whichever source fires first wins, the rest are dropped, and `run` happens exactly once.
 */
export interface FirstScreenSources {
  /** Calls back when Title has been created (it may never be, on a cold load of another screen). */
  readonly titleCreated: (cb: () => void) => void;
  /** Calls back on each committed route change; returns the way to stop listening. */
  readonly routeChanged: (cb: () => void) => () => void;
  /** Calls back after the next rendered frame, so the first screen is on the glass before the work starts. */
  readonly afterFrame: (cb: () => void) => void;
}

export function onFirstScreen(sources: FirstScreenSources, run: () => void): void {
  let fired = false;
  const stop = sources.routeChanged(() => fire());
  function fire(): void {
    if (fired) return;
    fired = true;
    stop();
    sources.afterFrame(run);
  }
  sources.titleCreated(fire);
}
