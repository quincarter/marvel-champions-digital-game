/**
 * Real DOM focus on one of a routed page's stops (a screen reader, Tab) moves the page's focus there too, for the page's
 * visit. A pointer press is the screen's own tap: the focus a native button takes from it is not followed, so a mouse or
 * touch press never brings the ring up.
 */
import { bindStopFocus } from "../dom/element-stops.js";
import type { RouteVisit } from "./route-visit.js";

export function followStopFocus(
  visit: Pick<RouteVisit, "listen" | "add" | "setTimeout">,
  root: HTMLElement,
  focus: (key: string) => void,
): void {
  let pressing = false;
  visit.listen(
    root,
    "pointerdown",
    () => {
      pressing = true;
      visit.setTimeout(() => (pressing = false), 0);
    },
    { capture: true },
  );
  visit.add(
    bindStopFocus(root, (key) => {
      if (!pressing) focus(key);
    }),
  );
}
