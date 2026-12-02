/**
 * How to play always takes the whole screen, but Settings' "Play the tutorial" starts it from Settings while the Title that
 * Settings was opened over is still up (`settings/settings-doors.ts#openHowToPlay`). A scene could draw over what stayed up;
 * a routed page cannot: a screen still running under the page counts as an overlay (`services/overlay-layer.ts#overlayUp`)
 * and leaves the page inert. So the hub stops every other routed screen still up as it comes up.
 */
import { routeForScene } from "../../router/routes.js";

/** The routed screens running beside `self` (the Board, the Title): stopped as the hub comes up. */
export function screensUnder(self: string, runningKeys: readonly string[]): string[] {
  return runningKeys.filter((key) => key !== self && routeForScene(key) !== undefined);
}
