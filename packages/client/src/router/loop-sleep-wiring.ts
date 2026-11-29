/**
 * The Phaser side of the loop sleep (`loop-sleep.ts`): what counts as "nothing needs the loop", and what wakes it.
 * Kept apart from the controller so the controller tests with fakes.
 *
 * `?loopsleep=off` keeps the loop running as before, to compare or to rule it out.
 */
import type Phaser from "phaser";
import { CHROME_SCENES, SCENES } from "../scenes/keys.js";
import { labelsWaitingForPaint } from "../ui/lazy-text.js";
import { LoopSleep } from "./loop-sleep.js";
import { routeForScene } from "./routes.js";

/** Scenes that run under every screen and draw nothing that moves on their own: the loader's text and the music. */
const QUIET: ReadonlySet<string> = new Set([SCENES.boot, SCENES.music]);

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
] as const;

interface ClockLike {
  readonly _active?: readonly unknown[];
  readonly _pendingInsertion?: readonly unknown[];
}

/** True when `scene` has a tween, a timer, a camera effect or a load that only the loop can finish. */
export function sceneBusy(scene: Phaser.Scene): boolean {
  if (scene.tweens.getTweens().length > 0) return true;
  const clock = scene.time as unknown as ClockLike;
  if ((clock._active?.length ?? 0) + (clock._pendingInsertion?.length ?? 0) > 0) return true;
  if (scene.load?.isLoading()) return true;
  return scene.cameras.cameras.some(
    (camera) => camera.fadeEffect.isRunning || camera.shakeEffect.isRunning || camera.flashEffect.isRunning,
  );
}

/**
 * Whether the loop may rest: a routed panel screen is up and nothing else but quiet chrome is, and none of them is mid
 * animation, load, timer or label paint, and no controller is connected (Phaser polls the pad in its loop).
 */
export function mayRest(game: Phaser.Game): boolean {
  const active = game.scene.getScenes(true);
  let panelUp = false;
  for (const scene of active) {
    const key = scene.sys.settings.key;
    const route = routeForScene(key);
    if (route) {
      if (route.kind !== "panel") return false;
      panelUp = true;
    } else if (!CHROME_SCENES.has(key) && !QUIET.has(key)) {
      // An overlay, a table scene, a dev demo: still drawn by Phaser, so it keeps the loop.
      return false;
    }
    if (sceneBusy(scene)) return false;
  }
  if (!panelUp || labelsWaitingForPaint() > 0) return false;
  return !(globalThis.navigator?.getGamepads?.() ?? []).some(Boolean);
}

/**
 * Whether the loop may sleep: on, unless `?loopsleep=off`. In a build with the test hooks (the e2e build) it is off unless
 * `?loopsleep=on`: the suite drives scenes by calling into them, with no window event to wake the loop, and reads frames.
 */
export function loopSleepWanted(search: string, testHooks = false): boolean {
  const value = new URLSearchParams(search).get("loopsleep");
  return testHooks ? value === "on" : value !== "off";
}

/**
 * Starts the loop sleep for `game`. `onActivity` is where the caller hangs its own wake triggers (a store subscription,
 * the router): it gets `poke`. Returns the controller, or null where the sleep is off.
 */
export function installLoopSleep(
  game: Phaser.Game,
  search: string,
  testHooks: boolean,
  onActivity: (poke: () => void) => void,
): LoopSleep | null {
  if (!loopSleepWanted(search, testHooks) || typeof window === "undefined") return null;
  const sleeper = new LoopSleep({
    loop: game.loop,
    mayRest: () => mayRest(game),
    now: () => performance.now(),
    setTimer: (fn, ms) => {
      const id = window.setTimeout(fn, ms);
      return () => window.clearTimeout(id);
    },
    afterFrames: (count, fn) => {
      let left = count;
      const onStep = (): void => {
        if (--left > 0) return;
        game.events.off("poststep", onStep);
        fn();
      };
      game.events.on("poststep", onStep);
    },
  });
  const poke = (): void => sleeper.poke();
  for (const name of WAKE_EVENTS) window.addEventListener(name, poke, { capture: true, passive: true });
  // A texture arriving moves a Phaser object on the next frame; an update that reaches a scene wakes it by starting one.
  game.textures.on("addtexture", poke);
  onActivity(poke);
  return sleeper;
}
