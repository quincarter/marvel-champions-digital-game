/**
 * The Title page's focus: its stops (read off the page's own `data-stop` parts), the order the menu walks, and the route rules
 * the old Title route carried (`scenes/title-world.ts#titleRouteOptions`), now the `FocusService`'s handlers.
 */
import { SYNC_NOW_STOP } from "../../../components/sync/mc-sync-chip/mc-sync-chip.types.js";
import { focusStopsOf } from "../../../dom/element-stops.js";
import { hasDesktopWindow } from "../../../platform/desktop-window.js";
import { SCENES } from "../../../scenes/keys.js";
import type { FocusHandlers, FocusStop } from "../../../services/focus/focus-service.js";
import { appRouter } from "../../../router/app-router.js";
import { pageInputOwnedElsewhere } from "../../../services/input-owner.js";
import type { ScreenHost } from "../../../services/screen-host.js";
import { titleMenuFocusOrder } from "../../../view/screen-focus.js";

export const CHROME_MUSIC_STOP = "chrome:music";
export const CHROME_REPORT_STOP = "chrome:report";
export const CHROME_LANGUAGE_STOP = "chrome:language";
export const CHROME_THEME_STOP = "chrome:theme";
export const CHROME_PROFILE_STOP = "chrome:profile";

/** The notice bar spans the window: its ring is inset this much so it stays on screen. */
const NOTICE_RING_INSET = 6;

const viewportBox = (el: Element): { x: number; y: number; width: number; height: number } => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, width: r.width, height: r.height };
};

export interface TitleStopsInput {
  readonly page: ParentNode;
  readonly wide: boolean;
  readonly gameIds: readonly string[];
  readonly civilWar: boolean;
  readonly onlinePanel: boolean;
  readonly continuable: boolean;
  readonly removeConfirm: boolean;
  readonly updateActions: readonly string[];
}

export interface TitleStops {
  readonly stops: readonly FocusStop[];
  readonly order: readonly string[];
  /** Each stop's box in the viewport, for the chrome slots and tests. */
  readonly box: (id: string) => { x: number; y: number; width: number; height: number } | null;
}

/** The page's stops and the order the menu walks (the notice first, the chrome row last). */
export function titleStopsOf(input: TitleStopsInput): TitleStops {
  const found = focusStopsOf(input.page, viewportBox);
  const stops: FocusStop[] = [];
  for (const [id, stop] of found) {
    if (!stop.element) continue;
    stops.push({
      id,
      element: stop.element,
      activate: () => stop.activate(),
      ...(stop.inspect ? { inspect: stop.inspect } : {}),
      ...(id === "release-notice" ? { inset: NOTICE_RING_INSET } : {}),
      view: () => {
        const view = typeof stop.view === "function" ? stop.view() : stop.view;
        return view ?? viewportBox(stop.element!);
      },
    });
  }
  const has = (id: string): boolean => found.has(id);
  const order = [
    ...(has("release-notice") ? ["release-notice"] : []),
    ...titleMenuFocusOrder({
      continuable: input.continuable,
      civilWar: input.civilWar,
      quit: hasDesktopWindow(),
      discord: !input.wide,
      updateActions: input.updateActions,
      gameIds: input.wide ? input.gameIds : [],
      removeConfirm: input.removeConfirm,
      gamesRow: !input.wide && input.gameIds.length > 0,
      onlinePanel: input.onlinePanel,
      syncNow: has(SYNC_NOW_STOP),
    }),
    "rank-badge",
    ...(input.wide ? ["chrome:discord", "chrome:mod-store"] : []),
    CHROME_PROFILE_STOP,
    CHROME_THEME_STOP,
    CHROME_LANGUAGE_STOP,
    CHROME_MUSIC_STOP,
    CHROME_REPORT_STOP,
  ];
  return {
    stops,
    order,
    box: (id) => {
      const el = found.get(id)?.element;
      return el ? viewportBox(el) : null;
    },
  };
}

export interface TitleFocusHooks {
  readonly host: ScreenHost;
  readonly scroller: () => HTMLElement | null;
  readonly focusChanged: (id: string | null) => void;
  readonly starting: () => boolean;
  /** The first stop that opens the games list (a game's Resume, the games row, the remove question's Keep it). */
  readonly gamesStop: () => string | undefined;
  readonly focusKey: (key: string) => void;
  readonly trophies: () => void;
}

const POPUPS: ReadonlySet<string> = new Set([SCENES.languagePopup, SCENES.musicPlayer, SCENES.reportIssue]);

/** The Title's rules for the focus service (the old `titleRouteOptions`). */
export function titleFocusHandlers(order: readonly string[], hooks: TitleFocusHooks): FocusHandlers {
  const { host } = hooks;
  return {
    order,
    // The icon row ends over the "Play online" panel on a wide screen: Down from it still goes to the menu column.
    notBelowChrome: ["play-online-host", "play-online-join"],
    // Up from the menu's first row reaches the icon row, then the notice bar above it.
    barAboveChrome: "release-notice",
    // The right stick scrolls a menu that is too tall for the window.
    onScroll: (_dx, dy) => hooks.scroller()?.scrollBy({ top: dy }),
    // The press glyphs on the focused control are the page's words: redraw them.
    onFocusChange: hooks.focusChanged,
    // The same policy a scene's keys and pad are under (`scenes/board/input.ts#inputOwnedElsewhere`), over the running scenes.
    blocked: () =>
      pageInputOwnedElsewhere({
        runningKeys: host.runningKeys(),
        screenKey: appRouter().current.scene,
        listHeld: (host.getScene(SCENES.achievementToast) as { listHeld?: boolean } | null)?.listHeld === true,
      }),
    // The pop-ups of the top row leave the page its keys but answer the pad themselves.
    padHeld: () => host.runningKeys().some((key) => POPUPS.has(key)),
    // R3 (and the Expand key, F / ;) snaps focus to the in-progress games, ready to scroll.
    onExpand: () => {
      if (hooks.starting()) return;
      const stop = hooks.gamesStop();
      if (stop) hooks.focusKey(stop);
    },
    // X (G / H) closes the Building your stats toast while it shows; its ✕ wears the glyph.
    onToggle: () => {
      if (host.isActive(SCENES.backfillToast))
        (host.getScene(SCENES.backfillToast) as unknown as { dismiss(): void }).dismiss();
    },
    // View / Back (and the Peek key) is the Trophy Room, the same as its button.
    onView: () => {
      if (!hooks.starting()) hooks.trophies();
    },
  };
}
