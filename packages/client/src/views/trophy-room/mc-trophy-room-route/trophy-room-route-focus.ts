/**
 * The Trophy Room's focus: its stops (read off the page's own `data-stop` parts, in viewport pixels) in the route's order
 * (`trophyStopOrder`: Back, Your stats, the filters, then every heading and achievement; only Close while a sheet is up),
 * and the rules the old scene route carried, now the `FocusService`'s handlers: B closes the sheet, then leaves; LB / RB
 * jump between the headings; PageUp / PageDown move a screenful; Home / End the first and last row; the right stick
 * scrolls the list; Y folds the filters; R3 opens or folds every family; X opens Your stats.
 */
import { focusStopsOf } from "../../../dom/element-stops.js";
import { scrollRegionBy } from "../../../dom/scroll-region.controller.js";
import { appRouter } from "../../../router/app-router.js";
import { SCENES } from "../../../scenes/keys.js";
import type { TrophyRoomFlow } from "../../../scenes/trophy-room/flow.js";
import { trophyStopOrder } from "../../../scenes/trophy-room/trophy-room-keys.js";
import type { FocusHandlers, FocusStop } from "../../../services/focus/focus-service.js";
import { viewportBox } from "../../../services/focus/focus-hooks.js";
import { padHeldByTopRowPopup, pageInputOwnedElsewhere } from "../../../services/input-owner.js";
import type { ScreenHost } from "../../../services/screen-host.js";
import type { TrophyRow } from "../../../view/trophy-room-model.js";

export interface TrophyRoomStops {
  readonly stops: readonly FocusStop[];
  readonly order: readonly string[];
}

export function trophyRoomStopsOf(
  page: ParentNode,
  rows: readonly TrophyRow[],
  filtersOpen: boolean,
  sheetOpen: boolean,
): TrophyRoomStops {
  const stops: FocusStop[] = [];
  for (const [id, stop] of focusStopsOf(page, viewportBox)) {
    if (!stop.element) continue;
    const element = stop.element;
    stops.push({
      id,
      element,
      activate: () => stop.activate(),
      ...(stop.ensureVisible ? { ensureVisible: stop.ensureVisible } : {}),
      view: () => {
        const view = typeof stop.view === "function" ? stop.view() : stop.view;
        return view ?? viewportBox(element);
      },
    });
  }
  const keys = stops.map((stop) => stop.id);
  // With a sheet up, its Close is the only stop.
  const order = sheetOpen ? keys.filter((key) => key === "close") : trophyStopOrder(rows, filtersOpen, keys);
  return { stops, order };
}

/** The stops on the route, in its order (only Close while a sheet is up): what the old route reported to the dev hooks. */
export function trophyRouteStops(read: TrophyRoomStops): FocusStop[] {
  const byId = new Map(read.stops.map((stop) => [stop.id, stop]));
  return read.order.flatMap((id) => byId.get(id) ?? []);
}

/** Scrolls a stop into view as a focus move does (through its scroll region, which remembers the place). */
export function revealTrophyStop(read: TrophyRoomStops, key: string): void {
  const stop = read.stops.find((each) => each.id === key);
  if (stop?.ensureVisible) stop.ensureVisible();
  else stop?.element.scrollIntoView?.({ block: "nearest", inline: "nearest" });
}

export interface TrophyRoomFocusHooks {
  readonly host: ScreenHost;
  readonly flow: TrophyRoomFlow;
  /** The achievements' list, while no sheet is up. */
  readonly scroller: () => HTMLElement | null;
}

export function trophyRoomFocusHandlers(order: readonly string[], hooks: TrophyRoomFocusHooks): FocusHandlers {
  const { flow } = hooks;
  return {
    order,
    onCancel: () => flow.cancel(),
    onPage: (direction) => flow.pageFocus(direction, hooks.scroller()?.clientHeight ?? 0),
    onTab: (direction) => flow.jumpFamily(direction),
    onHomeEnd: (edge) => flow.homeEnd(edge),
    onScroll: (_dx, dy) => {
      const list = flow.sheetOpen ? null : hooks.scroller();
      if (list) scrollRegionBy(list, { top: dy });
    },
    onFocusChange: (key) => flow.focusChanged(key),
    onInspect: () => flow.inspect(),
    onExpand: () => flow.expand(),
    onToggle: () => flow.openStats(),
    // An overlay over this page (the achievement toast's list, a pop-up from the top row) holds it while it is up.
    blocked: () =>
      pageInputOwnedElsewhere({
        runningKeys: hooks.host.runningKeys(),
        screenKey: appRouter().current.scene,
        listHeld: (hooks.host.getScene(SCENES.achievementToast) as { listHeld?: boolean } | null)?.listHeld === true,
      }),
    // A pop-up of the top row (the report dialog, the language menu) answers the pad itself: its B is not also the page's.
    padHeld: () => padHeldByTopRowPopup(hooks.host.runningKeys()),
  };
}
