/**
 * The lobby's focus stops: read off the page once it has rendered (`focusStopsOf`), minus those the open floating chat
 * covers (tab and the pad must not reach what the player cannot see), and handed to the route.
 */
import { focusStopsOf } from "../../dom/element-stops.js";
import type { FocusStop } from "../focus-route.js";
import { pointInRect } from "../../view/drag-gesture.js";
import type { Rect } from "../../view/layout.js";

export interface StopSource {
  readonly element: HTMLElement;
  rectOf(target: Element): Rect;
}

/** The stops in reading order, with the covered ones dropped (the chat's own `chat-*` stops stay). */
export function lobbyStops(
  source: StopSource,
  floatingChat: Rect | null,
): { readonly order: string[]; readonly stops: Map<string, FocusStop> } {
  const stops = focusStopsOf(source.element, (target) => source.rectOf(target));
  const order = [...stops.keys()];
  if (floatingChat) dropStopsUnder(order, stops, floatingChat);
  return { order, stops };
}

export function dropStopsUnder(order: string[], stops: Map<string, FocusStop>, panel: Rect): void {
  for (const key of [...order]) {
    if (key.startsWith("chat-")) continue;
    const stop = stops.get(key);
    if (!stop) continue;
    const rect = typeof stop.rect === "function" ? stop.rect() : stop.rect;
    if (!pointInRect(rect.x + rect.width / 2, rect.y + rect.height / 2, panel)) continue;
    stops.delete(key);
    order.splice(order.indexOf(key), 1);
  }
}
