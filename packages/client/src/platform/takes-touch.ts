/**
 * Whether the screen takes touch now. Asked each time, not Phaser's `game.device.input.touch`: that is read once as the
 * page loads and stays wrong on a page that starts taking touch later (a browser's phone view turned on).
 */
export function takesTouch(): boolean {
  return (globalThis.navigator?.maxTouchPoints ?? 0) > 0;
}
