/**
 * The room deck picker page's focus: its stops (read off the page's own `data-stop` parts, in viewport pixels) with those the
 * open details sheet covers dropped, and the rules the old scene route carried (Back closes the details first, a deck on its
 * way holds everything, the stick and paging scroll the details or the decks), now the `FocusService`'s handlers.
 */
import { deepActiveElement, focusStopsOf } from "../../../dom/element-stops.js";
import { SCENES } from "../../../scenes/keys.js";
import type { FocusHandlers, FocusStop } from "../../../services/focus/focus-service.js";
import { viewportBox } from "../../../services/focus/focus-hooks.js";
import { appRouter } from "../../../router/app-router.js";
import { pageInputOwnedElsewhere } from "../../../services/input-owner.js";
import type { ScreenHost } from "../../../services/screen-host.js";
import { isTextEntry } from "../../../view/keyboard-intent.js";

/** A page of the list, as a share of its height (PageUp / PageDown, the shoulder buttons). */
export const PAGE = 0.85;

export interface PickerStops {
  readonly stops: readonly FocusStop[];
  readonly order: readonly string[];
}

/** A sheet covers the whole screen: nothing under it is shown, so nothing under it can be pressed. */
export const coveredByDetails = (key: string): boolean => key !== "back" && !key.startsWith("panel:");

export function pickerStopsOf(page: ParentNode, sheetOpen: boolean): PickerStops {
  const found = focusStopsOf(page, viewportBox);
  const stops: FocusStop[] = [];
  for (const [id, stop] of found) {
    if (!stop.element) continue;
    if (sheetOpen && coveredByDetails(id)) continue;
    const element = stop.element;
    stops.push({
      id,
      element,
      activate: () => stop.activate(),
      ...(stop.inspect ? { inspect: stop.inspect } : {}),
      view: () => {
        const view = typeof stop.view === "function" ? stop.view() : stop.view;
        return view ?? viewportBox(element);
      },
    });
  }
  return { stops, order: stops.map((stop) => stop.id) };
}

export interface PickerFocusHooks {
  readonly host: ScreenHost;
  /** Back closes the open details first; with none open it leaves for the lobby. */
  readonly backOrClose: () => void;
  /** A deck is on its way: the page is held. */
  readonly picking: () => boolean;
  /** The element that scrolls under the focus: the details body or the decks. */
  readonly scroller: () => HTMLElement | null;
}

export function pickerFocusHandlers(order: readonly string[], hooks: PickerFocusHooks): FocusHandlers {
  const { host } = hooks;
  const scrollBy = (top: number): void => void hooks.scroller()?.scrollBy({ top });
  return {
    order,
    onCancel: hooks.backOrClose,
    blocked: () =>
      hooks.picking() ||
      pageInputOwnedElsewhere({
        runningKeys: host.runningKeys(),
        screenKey: appRouter().current.scene,
        listHeld: (host.getScene(SCENES.achievementToast) as { listHeld?: boolean } | null)?.listHeld === true,
      }),
    // The right stick, PageUp / PageDown and Home / End scroll what the focus is on: the details body from its own
    // buttons (or whenever the details are the whole screen), the decks otherwise. A field with the caret keeps the stick.
    onScroll: (_dx, dy) => {
      if (!isTextEntry(deepActiveElement())) scrollBy(dy);
    },
    onPage: (direction) => scrollBy(direction * (hooks.scroller()?.clientHeight ?? 400) * PAGE),
    onHomeEnd: (edge) => hooks.scroller()?.scrollTo({ top: edge === "home" ? 0 : Number.MAX_SAFE_INTEGER }),
  };
}
