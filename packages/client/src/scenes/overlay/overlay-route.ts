/**
 * The focus route every pop-up shares: the DOM ring, B / Escape closing it, the stick and the shoulder buttons scrolling
 * the element's own scroller, and the whole route standing aside while the pop-up is leaving or the caret is in a text
 * field. A pop-up's own options are laid over these (`OverlayScene`).
 */
import type { FocusRouteOptions } from "../focus-route.js";

/** How much of the scroller one page step moves. */
export const PAGE_SHARE = 0.8;

export interface OverlayRouteHost {
  readonly leaving: () => boolean;
  readonly typing: () => boolean;
  readonly scroller: () => { clientHeight: number; scrollBy(options: { top: number }): void } | null;
  readonly close: () => void;
  /** The route moved to this stop (or none): the browser's real focus follows it (`overlay-focus.ts`). */
  readonly follow?: (key: string | null) => void;
  readonly ring: NonNullable<FocusRouteOptions["ring"]>;
}

export function overlayRouteOptions(own: FocusRouteOptions, host: OverlayRouteHost): FocusRouteOptions {
  return {
    ring: host.ring,
    onCancel: () => host.close(),
    onScroll: (_dx, dy) => host.scroller()?.scrollBy({ top: dy }),
    onPage: (direction) => {
      const scroller = host.scroller();
      scroller?.scrollBy({ top: direction * (scroller.clientHeight || 300) * PAGE_SHARE });
    },
    ...own,
    onFocusChange: (key) => {
      host.follow?.(key);
      own.onFocusChange?.(key);
    },
    blocked: () => host.leaving() || host.typing() || (own.blocked?.() ?? false),
  };
}
