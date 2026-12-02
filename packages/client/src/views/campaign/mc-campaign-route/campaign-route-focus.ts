/**
 * A campaign page's focus on the page focus service: its stops (the page's own `data-stop` parts, in viewport pixels, in
 * the order the screen arranges), and the screen's focus rules as the service's handlers. The rules are the ones the
 * screen gave its scene route (`CampaignFocusOptions`), plus what every routed page adds: nothing reaches the page while
 * it is leaving or an overlay over it owns the input, and a pop-up of the top row keeps the pad to itself.
 */
import { focusStopsOf } from "../../../dom/element-stops.js";
import type { CampaignFocusOptions } from "../../../scenes/campaign/shared/campaign-screen-host.js";
import type { FocusStop as RouteStop } from "../../../scenes/focus-route.js";
import { viewportBox } from "../../../services/focus/focus-hooks.js";
import type { FocusHandlers, FocusStop } from "../../../services/focus/focus-service.js";
import { padHeldByTopRowPopup, pageInputOwnedElsewhere } from "../../../services/input-owner.js";

export interface CampaignStops {
  /** Every stop on the route, by key, in route order: what the screen reads as `host.stops`. */
  readonly byKey: ReadonlyMap<string, RouteStop>;
  /** The same stops for the focus service. */
  readonly stops: readonly FocusStop[];
  readonly order: readonly string[];
}

const boxOf = (rect: RouteStop["rect"] | NonNullable<RouteStop["view"]>) =>
  typeof rect === "function" ? rect() : rect;

/** The page's stops, arranged by the screen (`arrange` gets the keys in page order; default: all of them). */
export function campaignStopsOf(
  page: ParentNode,
  arrange?: (keys: readonly string[]) => readonly string[],
): CampaignStops {
  const all = focusStopsOf(page, viewportBox);
  const order = arrange ? arrange([...all.keys()]).filter((key) => all.has(key)) : [...all.keys()];
  const byKey = new Map(order.map((key) => [key, all.get(key)!] as const));
  const stops: FocusStop[] = [];
  for (const [id, stop] of byKey) {
    const element = stop.element;
    if (!element) continue;
    stops.push({
      id,
      element,
      activate: () => stop.activate(),
      ...(stop.inspect ? { inspect: () => stop.inspect?.() } : {}),
      ...(stop.ensureVisible ? { ensureVisible: stop.ensureVisible } : {}),
      ...(stop.disabled ? { disabled: true } : {}),
      view: () => (stop.view ? boxOf(stop.view) : viewportBox(element)),
    });
  }
  return { byKey, stops, order };
}

export interface CampaignFocusContext {
  /** A hand-over is under way: the page takes nothing. */
  readonly leaving: () => boolean;
  /** The keys of every running scene. */
  readonly runningKeys: () => readonly string[];
  /** The committed route's scene key (`appRouter().current.scene`). */
  readonly screenKey: () => string | undefined;
}

/** The screen's focus rules as the focus service's handlers, in `order`. */
export function campaignFocusHandlers(
  options: CampaignFocusOptions,
  order: readonly string[],
  context: CampaignFocusContext,
): FocusHandlers {
  const { onInspect } = options;
  return {
    order,
    ...(options.onCancel ? { onCancel: options.onCancel } : {}),
    ...(options.onPage ? { onPage: options.onPage } : {}),
    ...(options.onHomeEnd ? { onHomeEnd: options.onHomeEnd } : {}),
    ...(options.onFocusChange ? { onFocusChange: options.onFocusChange } : {}),
    ...(options.onScroll ? { onScroll: options.onScroll } : {}),
    ...(options.onTab ? { onTab: options.onTab } : {}),
    ...(options.onToggle ? { onToggle: options.onToggle } : {}),
    ...(options.onPause ? { onPause: options.onPause } : {}),
    ...(options.onView ? { onView: options.onView } : {}),
    ...(options.onExpand ? { onExpand: options.onExpand } : {}),
    ...(options.primary ? { primary: options.primary } : {}),
    ...(onInspect ? { onInspect: () => onInspect() } : {}),
    // An overlay over this page (Inspect, a question, a sheet) holds it while it is up, as does the screen's own rule.
    blocked: () =>
      context.leaving() ||
      pageInputOwnedElsewhere({
        runningKeys: context.runningKeys(),
        screenKey: context.screenKey(),
        listHeld: false,
      }) ||
      (options.blocked?.() ?? false),
    // A pop-up of the top row (the report dialog, the language menu) answers the pad itself: its B is not also the page's.
    padHeld: () => padHeldByTopRowPopup(context.runningKeys()),
  };
}
