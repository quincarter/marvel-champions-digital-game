/**
 * Past games' focus: its stops (read off the page's own `data-stop` parts, in viewport pixels) in the route's order
 * (`pastGamesFocusOrder`: Back, the tabs, the file and export buttons, the search, each game's row, then the details'
 * actions; a phone's popup routes only its Close and the actions), and the rules the old scene route carried, now the
 * `FocusService`'s handlers: B closes the phone's popup, then leaves; LB / RB step the tabs; PageUp / PageDown, Home / End
 * and the right stick scroll the details while the popup is up or the ring is on their actions, else the list. A text field
 * with the caret keeps the keys to itself in the service.
 */
import { focusStopsOf } from "../../../dom/element-stops.js";
import { scrollRegionBy } from "../../../dom/scroll-region.controller.js";
import { appRouter } from "../../../router/app-router.js";
import type { PastGamesFlow } from "../../../scenes/past-games/flow.js";
import { viewportBox } from "../../../services/focus/focus-hooks.js";
import type { FocusHandlers, FocusStop } from "../../../services/focus/focus-service.js";
import { padHeldByTopRowPopup, pageInputOwnedElsewhere } from "../../../services/input-owner.js";
import type { ScreenHost } from "../../../services/screen-host.js";
import { pastGamesFocusOrder } from "../../../view/screen-focus.js";

const ACTIONS = ["watch", "share", "export", "log", "remove"].map((action) => `action:${action}`);

export interface PastGamesStops {
  readonly stops: readonly FocusStop[];
  readonly order: readonly string[];
}

export function pastGamesStopsOf(
  page: ParentNode,
  gameIds: readonly string[],
  popup: boolean,
  removing = false,
): PastGamesStops {
  const stops: FocusStop[] = [];
  for (const [id, stop] of focusStopsOf(page, viewportBox)) {
    if (!stop.element) continue;
    const element = stop.element;
    stops.push({
      id,
      element,
      activate: () => stop.activate(),
      ...(stop.inspect ? { inspect: () => stop.inspect?.() } : {}),
      ...(stop.ensureVisible ? { ensureVisible: stop.ensureVisible } : {}),
      view: () => {
        const view = typeof stop.view === "function" ? stop.view() : stop.view;
        return view ?? viewportBox(element);
      },
    });
  }
  const keys = new Set(stops.map((stop) => stop.id));
  // The removal sheet (#1159) takes every press: only its own stops, in the order it draws them. Likewise the popup.
  const order = removing
    ? stops.map((stop) => stop.id).filter((id) => id.startsWith("remove:"))
    : popup
      ? ["close", ...ACTIONS]
      : pastGamesFocusOrder(gameIds).filter((key) => keys.has(key));
  return { stops, order };
}

export interface PastGamesFocusHooks {
  readonly host: ScreenHost;
  readonly flow: PastGamesFlow;
}

export function pastGamesFocusHandlers(order: readonly string[], hooks: PastGamesFocusHooks): FocusHandlers {
  const { flow } = hooks;
  return {
    order,
    onCancel: () => flow.cancel(),
    onTab: (direction) => flow.stepFilter(direction),
    onPage: (direction) => flow.pageScroll(direction),
    onHomeEnd: (edge) => flow.homeEnd(edge),
    onScroll: (_dx, dy) => {
      const scroller = flow.activeScroller();
      if (scroller) scrollRegionBy(scroller, { top: dy });
    },
    onFocusChange: (key) => flow.focusChanged(key),
    // An overlay over this page (a question, a sheet, Inspect) holds it while it is up.
    blocked: () =>
      pageInputOwnedElsewhere({
        runningKeys: hooks.host.runningKeys(),
        screenKey: appRouter().current.scene,
        listHeld: false,
      }),
    // A pop-up of the top row (the report dialog, the language menu) answers the pad itself: its B is not also the page's.
    padHeld: () => padHeldByTopRowPopup(hooks.host.runningKeys()),
  };
}
