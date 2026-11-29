/**
 * The lobby's focus stops: read off the page once it has rendered (`focusStopsOf`), minus those the open floating chat
 * covers (tab and the pad must not reach what the player cannot see), and handed to the route.
 */
import { focusStopsOf } from "../../dom/element-stops.js";
import type { FocusStop } from "../focus-route.js";
import { LOBBY_STOP } from "../../components/room-lobby/room-lobby.stops.js";
import { pointInRect } from "../../view/drag-gesture.js";
import type { Rect } from "../../view/layout.js";

export interface StopSource {
  readonly element: HTMLElement;
  rectOf(target: Element): Rect;
}

/**
 * The stops in reading order, with the covered ones dropped (the chat's own `chat-*` stops stay). `focusKey` moves the
 * route's focus: Down from the seat count's minus or plus goes to the first seat's Take (or its first action), not to
 * the wide Set deck button that lies straight below the narrow minus.
 */
export function lobbyStops(
  source: StopSource,
  floatingChat: Rect | null,
  focusKey: (key: string) => void = () => {},
): { readonly order: string[]; readonly stops: Map<string, FocusStop> } {
  const stops = focusStopsOf(source.element, (target) => source.rectOf(target));
  const order = [...stops.keys()];
  if (floatingChat) dropStopsUnder(order, stops, floatingChat);
  for (const key of [LOBBY_STOP.seatsLess, LOBBY_STOP.seatsMore]) {
    const stop = stops.get(key);
    if (!stop) continue;
    stops.set(key, {
      ...stop,
      steer: (direction) => {
        const first = direction === "down" ? firstSeatAction(order) : null;
        if (first === null) return stop.steer?.(direction) ?? false;
        focusKey(first);
        return true;
      },
    });
  }
  return { order, stops };
}

/** The first seat control after the seat count's buttons, in reading order: the first seat's Take (`seat:`), else its next action. */
export function firstSeatAction(order: readonly string[]): string | null {
  const after = order.slice(order.indexOf(LOBBY_STOP.seatsMore) + 1);
  return after.find((key) => /^(seat|play|give|deck):/.test(key)) ?? null;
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
