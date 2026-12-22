/**
 * Play online's focus: its stops (read off the page's own `data-stop` parts, in viewport pixels), the order they walk (Back,
 * Continue here when a seat is waiting, the name, the room server, Host, "Host on this network", Quick match (its pick chips, "Find a seat" or Cancel), the code, Join, "Try
 * another server", "Look for LAN games", the "LAN games" rows, "Official rooms too", then the "Live now" rows as they
 * come) and the rules the old scene route carried (Escape
 * and B back out, the right stick scrolls), now the `FocusService`'s handlers. A field with the caret keeps the keys, and a
 * press of Escape or B takes the caret out first: the service does both.
 */
import { deepActiveElement, focusStopsOf } from "../../../dom/element-stops.js";
import { isTextEntry } from "../../../view/keyboard-intent.js";
import { SCENES } from "../../../scenes/keys.js";
import type { FocusHandlers, FocusStop } from "../../../services/focus/focus-service.js";
import { viewportBox } from "../../../services/focus/focus-hooks.js";
import { appRouter } from "../../../router/app-router.js";
import { pageInputOwnedElsewhere } from "../../../services/input-owner.js";
import type { ScreenHost } from "../../../services/screen-host.js";

/** The fixed stops' order; the "Live now" rows follow. */
export const ONLINE_ORDER: readonly string[] = [
  "back",
  "continue",
  "name",
  "server",
  "host",
  "host-lan",
  "code",
  "join",
  "lan-support",
  "elsewhere",
  "lan-look",
];

export interface OnlineStops {
  readonly stops: readonly FocusStop[];
  readonly order: readonly string[];
}

export function onlineStopsOf(page: ParentNode): OnlineStops {
  const found = focusStopsOf(page, viewportBox);
  const stops: FocusStop[] = [];
  for (const [id, stop] of found) {
    if (!stop.element) continue;
    const element = stop.element;
    stops.push({
      id,
      element,
      activate: () => stop.activate(),
      view: () => {
        const view = typeof stop.view === "function" ? stop.view() : stop.view;
        return view ?? viewportBox(element);
      },
    });
  }
  const ids = stops.map((stop) => stop.id);
  const lan = ids.filter((id) => id.startsWith("lan:") || id.startsWith("lan-server:"));
  const rows = ids.filter((id) => id.startsWith("live:"));
  // Live now's search, Filters, Clear and filter chips (#1598), in page order, between the switch and the rows.
  const filters = ids.filter((id) => id.startsWith("live-") && id !== "live-both");
  // Quick match (#1599) sits between the Host buttons and the code field, its pick chips in page order.
  const quick = ids.filter((id) => id === "quick" || id.startsWith("quick"));
  const at = ONLINE_ORDER.indexOf("host-lan") + 1;
  return {
    stops,
    order: [
      ...ONLINE_ORDER.slice(0, at),
      ...quick,
      ...ONLINE_ORDER.slice(at),
      ...lan,
      "live-both",
      ...filters,
      ...rows,
    ],
  };
}

const isRowStop = (id: string): boolean => id.startsWith("live:") && !id.includes(":menu");

/**
 * Where focus goes once a row's Hide takes its menu away (#1598): `focused` is the menu item that was pressed
 * (`<row stop>:menu:hide-room`). The row's own stop if it is still there (shown dimmed), else the next row that is still
 * listed, else the search box.
 */
export function focusAfterHide(focused: string | null, before: readonly string[], after: readonly string[]): string {
  const at = focused?.indexOf(":menu") ?? -1;
  const row = focused !== null && at > 0 ? focused.slice(0, at) : null;
  if (row !== null && after.includes(row)) return row;
  const rows = before.filter(isRowStop);
  const left = new Set(after.filter(isRowStop));
  const next = row === null ? undefined : rows.slice(rows.indexOf(row) + 1).find((id) => left.has(id));
  return next ?? "live-search";
}

export interface OnlineFocusHooks {
  readonly host: ScreenHost;
  /** Back, as the Back button does (it cancels an opening room first). */
  readonly back: () => void;
  /** Closes a Live now row's open "⋯" menu; false when none was open. */
  readonly closeMenu: () => boolean;
  readonly scroller: () => HTMLElement | null;
}

export function onlineFocusHandlers(order: readonly string[], hooks: OnlineFocusHooks): FocusHandlers {
  const { host } = hooks;
  return {
    order,
    // Escape and B close an open row menu first (the service never moves DOM focus, and B makes no keydown), then go back.
    onCancel: () => {
      if (!hooks.closeMenu()) hooks.back();
    },
    // A field with the caret keeps the stick's scroll to itself, as it keeps the keys.
    onScroll: (_dx, dy) => {
      if (!isTextEntry(deepActiveElement())) hooks.scroller()?.scrollBy({ top: dy });
    },
    // The name prompt and the rejoin sheet are overlays over this page: the page is held while they are up.
    blocked: () =>
      pageInputOwnedElsewhere({
        runningKeys: host.runningKeys(),
        screenKey: appRouter().current.scene,
        listHeld: (host.getScene(SCENES.achievementToast) as { listHeld?: boolean } | null)?.listHeld === true,
      }),
  };
}
