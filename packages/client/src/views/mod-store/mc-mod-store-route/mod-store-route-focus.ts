/**
 * The Mod Store's focus: its stops (read off the page's own `data-stop` parts, in viewport pixels) in the route's order
 * (`modStoreFocusOrder`: Back, About, the tabs, the search box, sort and chips, then every tile; on a pack's page its buttons
 * before its cards; only Got it and Report under the heads-up), and the rules the old scene route carried, now the
 * `FocusService`'s handlers: B answers the heads-up, then goes back from a pack's page, then leaves; LB / RB step the tabs;
 * PageUp / PageDown and the right stick scroll the list; X (G / H on the keyboard) reopens the heads-up about mods. A search
 * box with the caret keeps its keys, and B, A and Start take the caret out: the focus service does both for a field on a page.
 */
import { focusStopsOf } from "../../../dom/element-stops.js";
import { appRouter } from "../../../router/app-router.js";
import { SCENES } from "../../../scenes/keys.js";
import type { ModStoreFlow } from "../../../scenes/mod-store/flow.js";
import { viewportBox } from "../../../services/focus/focus-hooks.js";
import type { FocusHandlers, FocusStop } from "../../../services/focus/focus-service.js";
import { padHeldByTopRowPopup, pageInputOwnedElsewhere } from "../../../services/input-owner.js";
import type { ScreenHost } from "../../../services/screen-host.js";
import { modStoreFocusOrder } from "../../../view/mod-store-page-model.js";

/** What the page is showing: the focus route differs between them. */
export type ModStoreView = "browse" | "pack" | "notice" | "settings";

export interface ModStoreStops {
  readonly stops: readonly FocusStop[];
  readonly order: readonly string[];
}

export const modStoreViewOf = (noticeOpen: boolean, packOpen: boolean, settingsOpen = false): ModStoreView =>
  noticeOpen ? "notice" : settingsOpen ? "settings" : packOpen ? "pack" : "browse";

export function modStoreStopsOf(page: ParentNode, view: ModStoreView): ModStoreStops {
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
        const box = typeof stop.view === "function" ? stop.view() : stop.view;
        return box ?? viewportBox(element);
      },
    });
  }
  return {
    stops,
    order: modStoreFocusOrder(
      stops.map((stop) => stop.id),
      view,
    ),
  };
}

export interface ModStoreFocusHooks {
  readonly host: ScreenHost;
  readonly flow: ModStoreFlow;
  /** Scrolls the list on screen (positive down). */
  readonly scroll: (pixels: number) => void;
  /** The page's height: a page of the list is half of it. */
  readonly height: () => number;
}

export function modStoreFocusHandlers(order: readonly string[], hooks: ModStoreFocusHooks): FocusHandlers {
  const { flow } = hooks;
  return {
    order,
    onCancel: () => flow.cancel(),
    // X (G / H on the keyboard) reopens the heads-up about mods.
    onToggle: () => flow.showNotice(),
    onTab: (direction) => flow.stepTab(direction),
    onPage: (direction) => hooks.scroll(direction * Math.max(80, hooks.height() * 0.5)),
    onScroll: (_dx, dy) => hooks.scroll(dy),
    // An overlay over this page (Inspect, Settings, a sync question) holds it while it is up.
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
