/**
 * Real DOM focus on one of a routed page's stops (a screen reader, Tab) moves the page's focus there too, for the page's
 * visit. A pointer press is the screen's own tap: the focus a native button takes from it is not followed, so a mouse or
 * touch press never brings the ring up. A finger's press lasts past its lift, until its click (`PressSpan`): the focus
 * the phone gives a tap comes after the lift, on whatever a step drawn on the lift put under the finger.
 */
import { bindStopFocus } from "../dom/element-stops.js";
import { PressSpan } from "../dom/press-span.js";
import type { RouteVisit } from "./route-visit.js";

export function followStopFocus(visit: Pick<RouteVisit, "add">, root: HTMLElement, focus: (key: string) => void): void {
  const press = new PressSpan();
  visit.add(press.bind(root));
  visit.add(
    bindStopFocus(root, (key) => {
      if (!press.on) focus(key);
    }),
  );
}
