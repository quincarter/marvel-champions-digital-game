/**
 * The Phaser side of the loop sleep (`loop-sleep.ts`): listeners, subscriptions and the one teardown. What counts as
 * "nothing needs the loop" is `loop-rest.ts`, passed in.
 *
 * `?loopsleep=off` keeps the loop running as before, to compare or to rule it out.
 */
import type Phaser from "phaser";
import { LoopSleep } from "./loop-sleep.js";

/** Window events that mean the player is there: each wakes the loop. Passive, so none can slow a scroll. */
const WAKE_EVENTS = [
  "pointerdown",
  "pointermove",
  "pointerup",
  "wheel",
  "keydown",
  "keyup",
  "touchstart",
  "touchmove",
  "resize",
  "focus",
  "visibilitychange",
  "gamepadconnected",
  "gamepaddisconnected",
  "orientationchange",
  "touchend",
  "pointercancel",
  "input",
  "scroll",
] as const;
/** Whether the address turns the sleep off (`?loopsleep=off`); on otherwise, in every build, the e2e one included. */
export const loopSleepWanted = (search: string): boolean => new URLSearchParams(search).get("loopsleep") !== "off";

/** The slice of `window` the sleep listens on. */
export interface WakeTarget {
  addEventListener(type: string, listener: () => void, options: AddEventListenerOptions): void;
  removeEventListener(type: string, listener: () => void, options: AddEventListenerOptions): void;
  setTimeout(fn: () => void, ms: number): number;
  clearTimeout(id: number): void;
}

/** What running the sleep hands back: the controller, and the one teardown for everything it set up. */
export interface InstalledLoopSleep {
  readonly sleeper: LoopSleep;
  /** Removes every listener, subscription and timer, and wakes the loop if this put it to sleep. Safe twice. */
  readonly dispose: () => void;
}

/**
 * Starts the loop sleep for `game`. `onActivity` is where the caller hangs its own wake triggers (a store subscription,
 * the router): it gets `poke` and returns what undoes them. The teardown also runs when the game is destroyed. Returns
 * null where the sleep is off.
 */
export function installLoopSleep(
  game: Phaser.Game,
  search: string,
  mayRest: () => boolean,
  wakeIn: () => number | null,
  onActivity: (poke: () => void) => () => void,
  target: WakeTarget | undefined = typeof window === "undefined" ? undefined : window,
): InstalledLoopSleep | null {
  if (!loopSleepWanted(search) || !target) return null;
  const sleeper = new LoopSleep({
    loop: game.loop,
    mayRest,
    wakeIn,
    now: () => performance.now(),
    setTimer: (fn, ms) => {
      const id = target.setTimeout(fn, ms);
      return () => target.clearTimeout(id);
    },
    afterFrames: (count, fn) => {
      let left = count;
      const onStep = (): void => {
        if (--left > 0) return;
        game.events.off("poststep", onStep);
        fn();
      };
      game.events.on("poststep", onStep);
      return () => game.events.off("poststep", onStep);
    },
  });
  const poke = (): void => sleeper.poke();
  const options = { capture: true, passive: true } as const;
  for (const name of WAKE_EVENTS) target.addEventListener(name, poke, options);
  // A texture arriving moves a Phaser object on the next frame; an update that reaches a scene wakes it by starting one.
  game.textures.on("addtexture", poke);
  const undoActivity = onActivity(poke);
  let done = false;
  const dispose = (): void => {
    if (done) return;
    done = true;
    for (const name of WAKE_EVENTS) target.removeEventListener(name, poke, options);
    game.textures.off("addtexture", poke);
    game.events.off("destroy", dispose);
    undoActivity();
    sleeper.dispose();
  };
  game.events.once("destroy", dispose);
  return { sleeper, dispose };
}
