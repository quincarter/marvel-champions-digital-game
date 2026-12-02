/**
 * Set up the table's focus: its stops (read off the page's own `data-stop` parts, in viewport pixels) in the route's order
 * (`scenes/table-setup/stop-order.ts`: document order, with Random for the first player after the last seat), and the rules
 * the old scene route carried, now the `FocusService`'s handlers: B is Back; Start / Menu deals; a held Y enlarges the
 * focused set's picture as the desktop hover does (`onInspectZoom`), and a tap of Y opens its cards.
 */
import { focusStopsOf } from "../../../dom/element-stops.js";
import { appRouter } from "../../../router/app-router.js";
import { SCENES } from "../../../scenes/keys.js";
import { stopOrderOf } from "../../../scenes/table-setup/stop-order.js";
import type { FocusHandlers, FocusStop } from "../../../services/focus/focus-service.js";
import { viewportBox } from "../../../services/focus/focus-hooks.js";
import { pageInputOwnedElsewhere } from "../../../services/input-owner.js";
import type { ScreenHost } from "../../../services/screen-host.js";

export interface TableSetupStops {
  readonly stops: readonly FocusStop[];
  readonly order: readonly string[];
}

export function tableSetupStopsOf(page: ParentNode): TableSetupStops {
  const stops: FocusStop[] = [];
  for (const [id, stop] of focusStopsOf(page, viewportBox)) {
    if (!stop.element) continue;
    const element = stop.element;
    stops.push({
      id,
      element,
      activate: () => stop.activate(),
      ...(stop.disabled ? { disabled: true } : {}),
      ...(stop.inspect ? { inspect: stop.inspect } : {}),
      ...(stop.ensureVisible ? { ensureVisible: stop.ensureVisible } : {}),
      view: () => {
        const view = typeof stop.view === "function" ? stop.view() : stop.view;
        return view ?? viewportBox(element);
      },
    });
  }
  return { stops, order: stopOrderOf(stops.map((stop) => stop.id)) };
}

export interface TableSetupFocusHooks {
  readonly host: ScreenHost;
  readonly back: () => void;
  /** Whether Deal it out is drawn and may deal now (not dealing, not leaving). */
  readonly canDeal: () => boolean;
  readonly hasStop: (key: string) => boolean;
  readonly zoom: (zooming: boolean) => void;
  readonly zoomEnabled: () => boolean;
  /** The focus moved: a held zoom follows it. */
  readonly focusChanged: () => void;
}

export function tableSetupFocusHandlers(order: readonly string[], hooks: TableSetupFocusHooks): FocusHandlers {
  return {
    order,
    onCancel: hooks.back,
    // Start / Menu (and A with nothing focused) deals: the way forward on this screen.
    primary: () => (hooks.hasStop("deal-it-out") && hooks.canDeal() ? "deal-it-out" : null),
    onInspectZoom: hooks.zoom,
    zoomEnabled: hooks.zoomEnabled,
    onFocusChange: hooks.focusChanged,
    // Inspect and the set sheets are overlays over this page: the page is held while they are up.
    blocked: () =>
      pageInputOwnedElsewhere({
        runningKeys: hooks.host.runningKeys(),
        screenKey: appRouter().current.scene,
        listHeld: (hooks.host.getScene(SCENES.achievementToast) as { listHeld?: boolean } | null)?.listHeld === true,
      }),
  };
}
