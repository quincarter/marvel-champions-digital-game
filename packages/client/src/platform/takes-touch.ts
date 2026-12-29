/**
 * Whether the screen takes touch now. Asked each time, not Phaser's `game.device.input.touch`: that is read once as the
 * page loads and stays wrong on a page that starts taking touch later (a browser's phone view turned on).
 *
 * Both signs Phaser looks for count: the Linux app's WebKit always says 0 touch points, and shows a touchscreen only by
 * having `ontouchstart`.
 */
export function takesTouch(
  touchPoints: number = globalThis.navigator?.maxTouchPoints ?? 0,
  root: object | undefined = globalThis.document?.documentElement,
): boolean {
  return touchPoints > 0 || (root !== undefined && "ontouchstart" in root);
}
