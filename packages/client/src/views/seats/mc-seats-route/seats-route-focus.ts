/**
 * Take your seats' focus: its stops (read off the page's own `data-stop` parts, in viewport pixels; while the Pick a deck
 * sheet is up, its rows and its Back alone) and the rules the old scene route carried, now the `FocusService`'s handlers:
 * B shuts what is open, then returns from the list to the filters, then closes an opened pack, then backs out; Y is the
 * filters' fold while a controller is in use (else a hero tile's Inspect, or the jump between the filters and the list); View
 * inspects the focused hero; LT / RT page its row; LB / RB step the seat being edited; X clears it; Start plays; the right
 * stick, PageUp / PageDown and Home / End scroll the roster.
 */
import { deepActiveElement, focusStopsOf } from "../../../dom/element-stops.js";
import { appRouter } from "../../../router/app-router.js";
import { SCENES } from "../../../scenes/keys.js";
import type { FocusHandlers, FocusStop } from "../../../services/focus/focus-service.js";
import { viewportBox } from "../../../services/focus/focus-hooks.js";
import { pageInputOwnedElsewhere } from "../../../services/input-owner.js";
import type { ScreenHost } from "../../../services/screen-host.js";
import { isTextEntry } from "../../../view/keyboard-intent.js";

/** A hero tile's stop key (`hero:<id>` or `hero-rec:<id>`). */
export const HERO_TILE = /^hero(-rec)?:/;

/** The stops of `root` (the page, or the Pick a deck sheet), each with what Y does on it. */
function stopsOf(root: ParentNode, inspect: (key: string, own: (() => void) | undefined) => () => void): FocusStop[] {
  const stops: FocusStop[] = [];
  for (const [id, stop] of focusStopsOf(root, viewportBox)) {
    if (!stop.element) continue;
    const element = stop.element;
    stops.push({
      id,
      element,
      activate: () => stop.activate(),
      ...(stop.disabled ? { disabled: true } : {}),
      inspect: inspect(id, stop.inspect),
      view: () => {
        const view = typeof stop.view === "function" ? stop.view() : stop.view;
        return view ?? viewportBox(element);
      },
    });
  }
  return stops;
}

export interface SeatsStopsHooks {
  /** Whether a controller is the input in use: Y is then the filters' fold. */
  readonly padMode: () => boolean;
  readonly toggleFilters: () => void;
  /** Y on a stop with no Inspect of its own: the jump between the filters and the list. */
  readonly jump: () => void;
  /** A hero tile's Inspect (its hero's card). */
  readonly inspectHero: (key: string) => void;
}

/** The page's stops; Y on a hero tile inspects its hero, on a stop with no Inspect of its own it jumps areas. */
export function seatsStopsOf(page: ParentNode, hooks: SeatsStopsHooks): FocusStop[] {
  return stopsOf(page, (key, own) => () => {
    if (hooks.padMode()) hooks.toggleFilters();
    else if (own) own();
    else if (HERO_TILE.test(key)) hooks.inspectHero(key);
    else hooks.jump();
  });
}

/**
 * The stops while the Pick a deck sheet is up: its rows and its Back, and nothing under it. The page also has a header Back
 * (`back`), so the stops are read from the sheet alone: two stops never share a key.
 */
export function sheetStopsOf(sheet: ParentNode): { readonly stops: FocusStop[]; readonly order: readonly string[] } {
  const stops = stopsOf(sheet, (_key, own) => () => own?.());
  const keys = stops.map((stop) => stop.id);
  return { stops, order: keys.filter((key) => key.startsWith("deck:")).concat("back") };
}

/** The Tinkerer sheet's stops in the order the pad walks them (#1558). */
const TINKERER_ORDER = [
  "tinkerer-use",
  "tinkerer-edit",
  "tinkerer-create",
  "tinkerer-import",
  "tinkerer-reroll",
  "tinkerer-close",
] as const;

/** The stops while the Tinkerer sheet is up: the choices it shows and its Back, and nothing under it. */
export function tinkererStopsOf(sheet: ParentNode): { readonly stops: FocusStop[]; readonly order: readonly string[] } {
  const stops = stopsOf(sheet, (_key, own) => () => own?.());
  const keys = new Set(stops.map((stop) => stop.id));
  return { stops, order: TINKERER_ORDER.filter((key) => keys.has(key)) };
}

export interface SeatsFocusHooks {
  readonly host: ScreenHost;
  readonly padMode: () => boolean;
  readonly focused: () => string | null;
  readonly hasStop: (key: string) => boolean;
  readonly cancel: () => void;
  readonly pageRow: (direction: 1 | -1) => void;
  readonly stepSeat: (direction: 1 | -1) => void;
  readonly clearSeat: (focused: string | null) => void;
  readonly inspectHero: (key: string) => void;
  readonly toggleFilters: () => void;
  readonly focusChanged: (key: string | null) => void;
  readonly scroller: () => HTMLElement | null;
}

export function seatsFocusHandlers(order: readonly string[], hooks: SeatsFocusHooks): FocusHandlers {
  return {
    order,
    onCancel: hooks.cancel,
    onFocusChange: hooks.focusChanged,
    // Start / Menu (and A with nothing focused) plays.
    primary: () => (hooks.hasStop("play") ? "play" : null),
    // View inspects the focused hero while a controller is in use (Y is the filters' fold then).
    onView: () => {
      const key = hooks.focused();
      if (hooks.padMode() && key !== null && HERO_TILE.test(key)) hooks.inspectHero(key);
    },
    // Y with nothing focused is still the filters' fold while a controller is in use.
    onInspect: () => {
      if (!hooks.padMode()) return false;
      hooks.toggleFilters();
      return true;
    },
    onTrigger: (trigger) => hooks.pageRow(trigger === "lt" ? -1 : 1),
    onTab: (direction) => hooks.stepSeat(direction),
    onToggle: () => hooks.clearSeat(hooks.focused()),
    // A field with the caret keeps the stick's scroll to itself, as it keeps the keys.
    onScroll: (_dx, dy) => {
      if (!isTextEntry(deepActiveElement())) hooks.scroller()?.scrollBy({ top: dy });
    },
    onPage: (direction) => {
      const scroller = hooks.scroller();
      scroller?.scrollBy({ top: direction * scroller.clientHeight * 0.85 });
    },
    onHomeEnd: (edge) => hooks.scroller()?.scrollTo({ top: edge === "home" ? 0 : Number.MAX_SAFE_INTEGER }),
    // Inspect, the unlock confirm, the clash sheet and the aspect lesson are over this page: it is held while they are up.
    blocked: () =>
      pageInputOwnedElsewhere({
        runningKeys: hooks.host.runningKeys(),
        screenKey: appRouter().current.scene,
        listHeld: (hooks.host.getScene(SCENES.achievementToast) as { listHeld?: boolean } | null)?.listHeld === true,
      }),
  };
}
