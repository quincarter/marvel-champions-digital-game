import { onWebKit } from "../art/memory-budget.js";

/**
 * Whether the screen takes touch now. Asked each time, not Phaser's `game.device.input.touch`: that is read once as the
 * page loads and stays wrong on a page that starts or stops taking touch later (a browser's phone view).
 *
 * The Linux app's WebKit always says 0 touch points, and shows a touchscreen only by having `ontouchstart`. Elsewhere
 * that one doesn't count: a browser never takes it back once its phone view is turned off.
 */
export function takesTouch(
  touchPoints: number = globalThis.navigator?.maxTouchPoints ?? 0,
  root: object | undefined = globalThis.document?.documentElement,
  webKit: boolean = onWebKit(),
): boolean {
  return touchPoints > 0 || (webKit && root !== undefined && "ontouchstart" in root);
}
