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
 * route's focus: Down from the seat count's minus or plus goes to the topmost seat control below it (the first seat's
 * Take, or its next action when it has none), not to the wide Set deck button that lies straight below the narrow minus.
 */
export function lobbyStops(
  source: StopSource,
  floatingChat: Rect | null,
  focusKey: (key: string) => void,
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
        if (direction !== "down") return stop.steer?.(direction) ?? false;
        const target = seatControlBelow(order, stops, stop);
        if (target === null) return false;
        focusKey(target);
        return true;
      },
    });
  }
  return { order, stops };
}

const rectOfStop = (stop: FocusStop): Rect => (typeof stop.rect === "function" ? stop.rect() : stop.rect);

/** The key families a seat card draws, from the shared builders (not literals): its Take / Leave, take over, give, deck. */
const SEAT_FAMILIES: readonly string[] = [LOBBY_STOP.seat, LOBBY_STOP.play, LOBBY_STOP.give, LOBBY_STOP.deck].map(
  (family) => family(""),
);

export const isSeatControl = (key: string): boolean => SEAT_FAMILIES.some((prefix) => key.startsWith(prefix));

/**
 * The seat control a Down from `from` reaches: among the seat cards' stops that are still reachable (a covered one was
 * dropped from `order`) and lie below `from`, the topmost, the leftmost on a tie, then reading order. Null when no seat
 * card has a control below it, and the route's own step runs.
 */
export function seatControlBelow(
  order: readonly string[],
  stops: ReadonlyMap<string, FocusStop>,
  from: FocusStop,
): string | null {
  const bottom = rectOfStop(from).y + rectOfStop(from).height;
  let best: { key: string; rect: Rect } | null = null;
  for (const key of order) {
    if (!isSeatControl(key)) continue;
    const stop = stops.get(key);
    if (!stop) continue;
    const rect = rectOfStop(stop);
    if (rect.y < bottom - 1) continue;
    if (!best || rect.y < best.rect.y - 1 || (Math.abs(rect.y - best.rect.y) <= 1 && rect.x < best.rect.x))
      best = { key, rect };
  }
  return best?.key ?? null;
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
