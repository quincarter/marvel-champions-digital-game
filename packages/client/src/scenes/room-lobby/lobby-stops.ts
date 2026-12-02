/**
 * The lobby's focus stops: read off the page once it has rendered (`focusStopsOf`, in viewport pixels), minus those the open
 * floating chat covers (tab and the pad must not reach what the player cannot see), and handed to the focus service.
 */
import { focusStopsOf } from "../../dom/element-stops.js";
import type { FocusStop } from "../../services/focus/focus-service.js";
import { viewportBox } from "../../services/focus/focus-hooks.js";
import { isSeatStop, LOBBY_STOP } from "../../components/room-lobby/room-lobby.stops.js";
import { pointInRect } from "../../view/drag-gesture.js";
import type { Rect } from "../../view/layout.js";

/** Where a stop is: what the geometry rules read, apart from the control itself. */
export interface RectStop {
  readonly rect: Rect | (() => Rect);
}

const rectOfStop = (stop: RectStop): Rect => (typeof stop.rect === "function" ? stop.rect() : stop.rect);

/**
 * The stops in reading order, with the covered ones dropped (the chat's own `chat-*` stops stay). `focusKey` moves the
 * focus: Down from the seat count's minus or plus goes to the topmost seat control below it (the first seat's Take, or its
 * next action when it has none), not to the wide Set deck button that lies straight below the narrow minus.
 */
export function lobbyStopsOf(
  page: ParentNode,
  floatingChat: Rect | null,
  focusKey: (key: string) => void,
): { readonly order: string[]; readonly stops: FocusStop[] } {
  const found = focusStopsOf(page, viewportBox);
  const rects = new Map<string, RectStop>();
  const order: string[] = [];
  for (const [id, stop] of found) {
    if (!stop.element) continue;
    rects.set(id, { rect: () => viewportBox(stop.element!) });
    order.push(id);
  }
  if (floatingChat) dropStopsUnder(order, rects, floatingChat);
  const stops: FocusStop[] = [];
  for (const id of order) {
    const stop = found.get(id)!;
    const element = stop.element!;
    const base: FocusStop = {
      id,
      element,
      activate: () => stop.activate(),
      ...(stop.inspect ? { inspect: stop.inspect } : {}),
      view: () => {
        const view = typeof stop.view === "function" ? stop.view() : stop.view;
        return view ?? viewportBox(element);
      },
    };
    stops.push(
      id === LOBBY_STOP.seatsLess || id === LOBBY_STOP.seatsMore
        ? {
            ...base,
            steer: (direction) => {
              if (direction !== "down") return false;
              const target = seatControlBelow(order, rects, rects.get(id)!);
              if (target === null) return false;
              focusKey(target);
              return true;
            },
          }
        : base,
    );
  }
  return { order, stops };
}

/**
 * The seat control a Down from `from` reaches: among the seat cards' stops that are still reachable (a covered one was
 * dropped from `order`) and lie below `from`, the topmost, the leftmost on a tie, then reading order. Null when no seat
 * card has a control below it, and the service's own step runs.
 */
export function seatControlBelow(
  order: readonly string[],
  stops: ReadonlyMap<string, RectStop>,
  from: RectStop,
): string | null {
  const bottom = rectOfStop(from).y + rectOfStop(from).height;
  let best: { key: string; rect: Rect } | null = null;
  for (const key of order) {
    if (!isSeatStop(key)) continue;
    const stop = stops.get(key);
    if (!stop) continue;
    const rect = rectOfStop(stop);
    if (rect.y < bottom - 1) continue;
    if (!best || rect.y < best.rect.y - 1 || (Math.abs(rect.y - best.rect.y) <= 1 && rect.x < best.rect.x))
      best = { key, rect };
  }
  return best?.key ?? null;
}

export function dropStopsUnder(order: string[], stops: Map<string, RectStop>, panel: Rect): void {
  for (const key of [...order]) {
    if (key.startsWith("chat-")) continue;
    const stop = stops.get(key);
    if (!stop) continue;
    const rect = rectOfStop(stop);
    if (!pointInRect(rect.x + rect.width / 2, rect.y + rect.height / 2, panel)) continue;
    stops.delete(key);
    order.splice(order.indexOf(key), 1);
  }
}
