import type { RouteDef } from "../../router/routes.js";
import { SCENES } from "../keys.js";

/**
 * The screen the Cloud sync overlay's Account button opens over and returns to: the committed route, when it is a panel
 * that is up (never the table, and never Account itself: opened from Account's Cloud sync link, the button would make
 * Account's Back return to Account). Null hides the button.
 */
export function accountReturnScene(
  route: Pick<RouteDef, "kind" | "scene">,
  isActive: (scene: string) => boolean,
): string | null {
  if (route.kind !== "panel" || route.scene === SCENES.account) return null;
  return isActive(route.scene) ? route.scene : null;
}
