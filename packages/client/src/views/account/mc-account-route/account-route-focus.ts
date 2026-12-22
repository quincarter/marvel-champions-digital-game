/**
 * The Account page's focus: its stops (read off the page's own `data-stop` parts, in viewport pixels) in document order
 * with Back first, or only the sign-out question's Cancel and Sign out while it is up; B or Escape closes the question,
 * a rename or the email step before it leaves ("This device already has saves" has no primary stop, so A or Enter with
 * nothing focused answers nothing, and B there is its Cancel); the right stick and the page keys scroll the body.
 */
import { focusStopsOf } from "../../../dom/element-stops.js";
import { scrollRegionBy } from "../../../dom/scroll-region.controller.js";
import type { AccountFlow } from "../../../scenes/account/flow.js";
import { viewportBox } from "../../../services/focus/focus-hooks.js";
import type { FocusHandlers, FocusStop } from "../../../services/focus/focus-service.js";

export interface AccountStops {
  readonly stops: readonly FocusStop[];
  readonly order: readonly string[];
}

/** The one thing to do on an installed app's sign-in steps: A or Enter with nothing focused, as after a step changed. */
const PRIMARY = ["app-return", "app-code-field", "app-browser"] as const;
const QUESTION = ["ok", "cancel"] as const;

export function accountStopsOf(page: ParentNode, confirming: boolean): AccountStops {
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
  const order = confirming
    ? QUESTION.filter((key) => keys.includes(key))
    : ["back", ...keys.filter((key) => key !== "back")].filter((key) => keys.includes(key));
  return { stops, order };
}

export interface AccountFocusHooks {
  readonly flow: AccountFlow;
  /** The body's scrolling box, while no question is up. */
  readonly scroller: () => HTMLElement | null;
}

export function accountFocusHandlers(order: readonly string[], hooks: AccountFocusHooks): FocusHandlers {
  const { flow } = hooks;
  return {
    order,
    primary: () => PRIMARY.find((key) => order.includes(key)) ?? null,
    onCancel: () => flow.cancel(),
    onPage: (direction) => {
      const list = flow.confirming ? null : hooks.scroller();
      if (list) scrollRegionBy(list, { top: direction * list.clientHeight * 0.85 });
    },
    onScroll: (_dx, dy) => {
      const list = flow.confirming ? null : hooks.scroller();
      if (list) scrollRegionBy(list, { top: dy });
    },
  };
}
