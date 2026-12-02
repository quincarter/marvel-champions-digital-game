/**
 * Your stats' focus on the routed page: its stops (read off the page's own `data-stop` parts, in viewport pixels, in the
 * page's reading order as the scene's route took them; the Matchups grid is the one stop whose arrows walk its cells) and
 * the rules the scene's route carried, now the `FocusService`'s handlers: B goes Back; LB / RB and the zone keys step the
 * tabs; LT / RT pick the Matchups grid or step the hero; PageUp / PageDown and Home / End page the list or the grid; the
 * right stick pans the grid and scrolls the list; X goes to the filter chips; View flips You / Everyone.
 *
 * The keyboard's half of that last one is not the service's: its Peek key (R / P) is the zone key that steps back a tab
 * here, as it was, and the switch is Shift+B / Shift+N (the log's key). `statsKeyOf` reads both, for the page's own key
 * listener.
 */
import { focusStopsOf } from "../../../dom/element-stops.js";
import { scrollRegionBy } from "../../../dom/scroll-region.controller.js";
import { appRouter } from "../../../router/app-router.js";
import { SCENES } from "../../../scenes/keys.js";
import type { PlayerStatsFlow } from "../../../scenes/player-stats/flow.js";
import { viewportBox } from "../../../services/focus/focus-hooks.js";
import type { FocusHandlers, FocusStop } from "../../../services/focus/focus-service.js";
import { padHeldByTopRowPopup, pageInputOwnedElsewhere } from "../../../services/input-owner.js";
import type { ScreenHost } from "../../../services/screen-host.js";
import { shortcutsFor, type KeyboardHand } from "../../../view/input-shortcuts.js";
import { navIntentOf, peekExpandOf, type KeyEventLike } from "../../../view/keyboard-intent.js";

/** What the stops and the handlers read of the page. */
export interface StatsRoutePage extends ParentNode {
  readonly grid:
    | (HTMLElement & {
        readonly cursorCell?: Element | null;
        readonly scroller?: HTMLElement | null;
        reveal(): void;
        step(direction: "up" | "down" | "left" | "right"): boolean;
      })
    | null;
  readonly list: { readonly scroller?: HTMLElement | null } | null;
  /** The open "Show more" popup's scrolling body (#1135). */
  readonly moreScroller?: HTMLElement | null;
}

export interface PlayerStatsStops {
  readonly stops: readonly FocusStop[];
  readonly order: readonly string[];
}

export function playerStatsStopsOf(page: StatsRoutePage): PlayerStatsStops {
  const stops: FocusStop[] = [];
  const grid = page.grid;
  for (const [id, stop] of focusStopsOf(page, viewportBox)) {
    if (!stop.element) continue;
    const element = stop.element;
    if (id === "grid:cell" && grid) {
      // The grid is one stop whose arrows walk its cells; at its edge the arrow leaves it.
      stops.push({
        id,
        element,
        box: () => viewportBox(grid.cursorCell ?? grid.scroller ?? grid),
        view: () => viewportBox(grid.scroller ?? grid),
        activate: () => undefined,
        ensureVisible: () => grid.reveal(),
        steer: (direction) => grid.step(direction),
      });
      continue;
    }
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
  // The page's reading order, as the scene's route took it.
  return { stops, order: stops.map((stop) => stop.id) };
}

export interface PlayerStatsFocusHooks {
  readonly host: ScreenHost;
  readonly flow: PlayerStatsFlow;
  readonly page: () => StatsRoutePage | null;
}

export function playerStatsFocusHandlers(order: readonly string[], hooks: PlayerStatsFocusHooks): FocusHandlers {
  const { flow } = hooks;
  return {
    order,
    onCancel: () => flow.back(),
    onTab: (direction) => flow.stepTab(direction),
    onTrigger: (trigger) => flow.trigger(trigger),
    onPage: (direction) => flow.pageFocus(direction),
    onHomeEnd: (edge) => flow.focusEdge(edge),
    onScroll: (dx, dy) => {
      const page = hooks.page();
      const popup = page?.moreScroller;
      if (popup) return scrollRegionBy(popup, { top: dy });
      page?.grid?.scroller?.scrollBy({ left: dx, top: dy });
      const column = page?.list?.scroller;
      if (column) scrollRegionBy(column, { top: dy });
    },
    // X (G / H): to the filter chips, opening them on a phone (on Everyone, which has none, to the You / Everyone chips).
    onToggle: () => flow.focusFilters(),
    // View on a pad: the other side of the You / Everyone switch (the keyboard's is `statsKeyOf`).
    onView: () => flow.toggleSource(),
    // The grid's chips and its cursor can sit far apart across the screen: an arrow still goes from one to the other.
    reachAcross: hooks.page()?.grid != null,
    // An overlay over this page (Inspect, a question, the achievement toast's list) holds it while it is up.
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

/**
 * The page's own keys, the ones the focus service does not give it as they were: Shift+B / Shift+N flip You / Everyone
 * (`"source"`), and the Peek key (R / P) steps back a tab as the zone key it also is (`"tab-previous"`) rather than reaching
 * the service's View. Null for every other key (the service's).
 */
export function statsKeyOf(event: KeyEventLike & { readonly repeat?: boolean }, hand: KeyboardHand) {
  if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return null;
  if (shortcutsFor(event, hand).includes("log")) return "source" as const;
  // A key with a navigation meaning is the service's; a held Peek key is already a zone key there.
  if (event.shiftKey || navIntentOf(event, hand) !== null) return null;
  if (peekExpandOf(event, hand) !== "peek") return null;
  const ids = shortcutsFor(event, hand);
  return ids.includes("zoneUp") ? ("tab-previous" as const) : ids.includes("zoneDown") ? ("tab-next" as const) : null;
}
