/**
 * Runs the app-wide startup work (idle scene preload, stats backfill, global uploads...) once, when the first usable screen
 * is up: Title's first create, or the first routed screen a cold load of an address such as `/decks` opens in its place
 * (`router/app-router.ts#takeColdStart`). Title is not the only way in, so startup cannot hang on Title alone.
 *
 * A route commits as its scene *starts* (`router/scene-bridge.ts`), before the scene has loaded its chunk and pictures and
 * made its screen; so a routed screen counts once its scene has been created, as Title does. Otherwise the startup work
 * (the idle preload above all) would compete with the very screen the player is waiting for.
 *
 * Pure: the event sources are passed in (`main.ts` wires them to Phaser and the router), so the rule is tested without a
 * game. Whichever screen is up first wins, the rest are dropped, and `run` happens exactly once.
 */
export interface FirstScreenSources {
  /** Calls back when Title has been created (it may never be, on a cold load of another screen). */
  readonly titleCreated: (cb: () => void) => void;
  /** Calls back on each committed route change with the route's scene key; returns the way to stop listening. */
  readonly routeChanged: (cb: (scene: string) => void) => () => void;
  /** Calls back once the scene `scene` has been created (at once when it already has). */
  readonly sceneCreated: (scene: string, cb: () => void) => void;
  /** Calls back after the next rendered frame, so the first screen is on the glass before the work starts. */
  readonly afterFrame: (cb: () => void) => void;
}

export function onFirstScreen(sources: FirstScreenSources, run: () => void): void {
  let fired = false;
  // Each screen committed before one is up is watched: a screen that never gets made (its chunk failed) does not hold it.
  const stop = sources.routeChanged((scene) => sources.sceneCreated(scene, fire));
  function fire(): void {
    if (fired) return;
    fired = true;
    stop();
    sources.afterFrame(run);
  }
  sources.titleCreated(fire);
}
