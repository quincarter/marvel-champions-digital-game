/**
 * Extras' focus: its stops (read off the page's own `data-stop` parts, in viewport pixels) in the route's order (Back, the
 * two doors, the eight tabs, the Music tab's player, then the tiles or song rows), and the rules the old scene route
 * carried, now the `FocusService`'s handlers: B leaves; LB / RB step the tabs; Page Up / Down page the shelf; the right
 * stick scrolls it. The page is held while the viewer (or any other overlay) is up over it.
 */
import { focusStopsOf } from "../../../dom/element-stops.js";
import { appRouter } from "../../../router/app-router.js";
import { SCENES } from "../../../scenes/keys.js";
import type { ExtrasFlow } from "../../../scenes/extras/flow.js";
import { EXTRAS_PAGE_TAB_IDS } from "../../../view/extras-model.js";
import type { FocusHandlers, FocusStop } from "../../../services/focus/focus-service.js";
import { viewportBox } from "../../../services/focus/focus-hooks.js";
import { padHeldByTopRowPopup, pageInputOwnedElsewhere } from "../../../services/input-owner.js";
import type { ScreenHost } from "../../../services/screen-host.js";

/** How far a page (Page Up / Down) scrolls, as a share of the shelf's height. */
const PAGE = 0.9;

export interface ExtrasStops {
  readonly stops: readonly FocusStop[];
  readonly order: readonly string[];
}

/** A page part's `data-stop` as a route key: the player's controls and the volume slider's steps are the player's. */
export const extrasStopKey = (key: string): string =>
  /^(volume-|shuffle$|next$|pause$)/.test(key) ? `player:${key}` : key;

export function extrasStopsOf(page: ParentNode): ExtrasStops {
  const stops: FocusStop[] = [];
  for (const [key, stop] of focusStopsOf(page, viewportBox)) {
    if (!stop.element) continue;
    const element = stop.element;
    stops.push({
      id: extrasStopKey(key),
      element,
      activate: () => stop.activate(),
      ...(stop.inspect ? { inspect: stop.inspect } : {}),
      ...(stop.ensureVisible ? { ensureVisible: stop.ensureVisible } : {}),
      view: () => {
        const view = typeof stop.view === "function" ? stop.view() : stop.view;
        return view ?? viewportBox(element);
      },
    });
  }
  const keys = stops.map((stop) => stop.id);
  const has = new Set(keys);
  const order = [
    "back",
    "trophies",
    "credits",
    ...EXTRAS_PAGE_TAB_IDS.map((tab) => `tab:${tab}`),
    ...keys.filter((key) => key.startsWith("player:")),
    ...keys.filter((key) => key.startsWith("tile:")),
    ...keys.filter((key) => key.startsWith("mod:")),
  ].filter((key) => has.has(key));
  return { stops, order };
}

export interface ExtrasFocusHooks {
  readonly host: ScreenHost;
  readonly flow: ExtrasFlow;
  /** The body's scrolling element: the shelf grid or the song list. */
  readonly scroller: () => HTMLElement | null;
}

export function extrasFocusHandlers(order: readonly string[], hooks: ExtrasFocusHooks): FocusHandlers {
  const { flow } = hooks;
  return {
    order,
    onCancel: () => flow.back(),
    // LB / RB (and the zone keys) step the tabs along the top; Page Up / Down still page the shelf.
    onTab: (direction) => flow.stepTab(direction),
    onPage: (direction) => {
      const scroller = hooks.scroller();
      scroller?.scrollBy({ top: direction * scroller.clientHeight * PAGE });
    },
    onScroll: (_dx, dy) => hooks.scroller()?.scrollBy({ top: dy }),
    // The viewer over this page (or any other overlay, a pop-up from the top row) holds it while it is up.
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
