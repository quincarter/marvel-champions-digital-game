/**
 * How to play's focus: its stops (read off the page's own `data-stop` parts, in viewport pixels) in the old route's order
 * (`howToPlayFocusOrder`: the close, the lessons, the aspects, Rules & glossary, the box pages, Continue learning), and the
 * rules the old scene route carried, now the `FocusService`'s handlers: B leaves for the Title; Start presses Continue
 * learning (the hub's one forward action); the right stick and PageUp / PageDown scroll the body. The Rules reference
 * opened over the hub owns the keys and the pad while it is up (`blocked`).
 */
import { focusStopsOf } from "../../../dom/element-stops.js";
import { appRouter } from "../../../router/app-router.js";
import { SCENES } from "../../../scenes/keys.js";
import type { HowToPlayFlow } from "../../../scenes/how-to-play/flow.js";
import type { FocusHandlers, FocusStop } from "../../../services/focus/focus-service.js";
import { viewportBox } from "../../../services/focus/focus-hooks.js";
import { padHeldByTopRowPopup, pageInputOwnedElsewhere } from "../../../services/input-owner.js";
import type { ScreenHost } from "../../../services/screen-host.js";
import { howToPlayFocusOrder, type HowToPlayModules } from "../../../view/how-to-play-model.js";

export interface HowToPlayStops {
  readonly stops: readonly FocusStop[];
  readonly order: readonly string[];
}

export function howToPlayStopsOf(page: ParentNode, modules: HowToPlayModules): HowToPlayStops {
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
  return { stops, order: howToPlayFocusOrder(modules) };
}

export interface HowToPlayFocusHooks {
  readonly host: ScreenHost;
  readonly flow: HowToPlayFlow;
  /** The body's native scroller. */
  readonly scroller: () => HTMLElement | null;
  /** The page's height in pixels: PageUp / PageDown scroll most of a screenful. */
  readonly height: () => number;
}

export function howToPlayFocusHandlers(order: readonly string[], hooks: HowToPlayFocusHooks): FocusHandlers {
  const { flow } = hooks;
  return {
    order,
    onCancel: () => flow.leave(),
    // Start is "forward": it presses Continue learning, the hub's one primary action.
    primary: () => "continue-learning",
    onScroll: (_dx, dy) => hooks.scroller()?.scrollBy({ top: dy }),
    onPage: (direction) => hooks.scroller()?.scrollBy({ top: direction * hooks.height() * 0.7 }),
    // The Rules reference over the hub (a modal panel), or any other overlay, holds the page while it is up.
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
