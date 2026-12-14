/**
 * What counts as "nothing needs the loop" (`loop-sleep.ts` sleeps only while this says so), and the window events
 * that mean the player is there. Apart from the wiring so the wiring tests without Phaser.
 */
import type Phaser from "phaser";
import { CHROME_SCENES, SCENES } from "../scenes/keys.js";
import { labelsWaitingForPaint } from "../ui/lazy-text.js";
import { routeForScene } from "./routes.js";

/** Scenes that run under every screen and draw nothing that moves on their own: the loader's text and the music. */
const QUIET: ReadonlySet<string> = new Set([SCENES.boot, SCENES.music]);

/** Toast scenes that animate and place themselves in `update()`, with no tween or timer: while one is up, the loop runs. */
const ANIMATING: ReadonlySet<string> = new Set([
  SCENES.padToast,
  SCENES.roomToast,
  SCENES.roomReadyToast,
  SCENES.backfillToast,
]);

/** A scene that is always launched but only moves while it shows something says so (the achievement popup). */
interface KeepsLoopAwake {
  readonly keepsLoopAwake?: boolean;
}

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
/** A Lit page is the current route (no scene draws it): the loop may rest with only quiet chrome up (`router/mc-app.ts`). */
let pageRouteUp = false;

export function setPageRouteUp(up: boolean): void {
  pageRouteUp = up;
}

export function mayRest(game: Phaser.Game): boolean {
  const active = game.scene.getScenes(true);
  let panelUp = pageRouteUp;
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
    if (ANIMATING.has(key) || (scene as unknown as KeepsLoopAwake).keepsLoopAwake === true) return false;
    if (sceneBusy(scene)) return false;
  }
  if (!panelUp || labelsWaitingForPaint() > 0) return false;
  return !(globalThis.navigator?.getGamepads?.() ?? []).some(Boolean);
}
