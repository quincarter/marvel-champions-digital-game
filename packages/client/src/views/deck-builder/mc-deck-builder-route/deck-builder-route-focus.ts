/**
 * The deck builder page's focus handlers: what the old scene route carried (Back on B, the tab steps on LB / RB, the paging and
 * the right stick over the main list), now the `FocusService`'s. The stops themselves are read off the page's `data-stop`
 * parts by `scenes/deck-builder/builder-stops.ts`.
 */
import { deepActiveElement } from "../../../dom/element-stops.js";
import { appRouter } from "../../../router/app-router.js";
import type { BuilderActions } from "../../../scenes/deck-builder/builder-actions.js";
import { SCENES } from "../../../scenes/keys.js";
import type { FocusHandlers, FocusStop } from "../../../services/focus/focus-service.js";
import { pageInputOwnedElsewhere } from "../../../services/input-owner.js";
import type { ScreenHost } from "../../../services/screen-host.js";
import { isTextEntry } from "../../../view/keyboard-intent.js";
import type { McDeckBuilderPage } from "../mc-deck-builder-page/mc-deck-builder-page.js";

/** A page scrolls by this much of the list's height. */
const PAGE = 0.9;

export interface BuilderFocusHooks {
  readonly host: ScreenHost;
  readonly page: () => McDeckBuilderPage | null;
  readonly actions: () => BuilderActions | null;
  readonly stops: () => ReadonlyMap<string, FocusStop>;
}

/** Something drawn over the builder owns the keys and the pad: Inspect, the cheat sheet, the pack picker, Cameo's ally picker, the aspect lesson. */
export const builderOverlayUp = (host: ScreenHost): boolean =>
  host.isActive(SCENES.inspect) ||
  host.isActive(SCENES.searchHelp) ||
  host.isActive(SCENES.poolPick) ||
  host.isActive(SCENES.cameoPick) ||
  host.isActive(SCENES.aspectLesson);

export function builderFocusHandlers(order: readonly string[], hooks: BuilderFocusHooks): FocusHandlers {
  const scroller = (): HTMLElement | null => hooks.page()?.mainScroller ?? null;
  const scrollMain = (pixels: number): void => void scroller()?.scrollBy({ top: pixels });
  return {
    order,
    // B is the Back button (which asks to confirm when there are unsaved changes).
    onCancel: () => hooks.stops().get("back")?.activate?.(),
    // The builder's own pop-ups (and the aspect lesson, which `overlayUp` also counts as a routed scene over the screen).
    blocked: () =>
      builderOverlayUp(hooks.host) ||
      pageInputOwnedElsewhere({
        runningKeys: hooks.host.runningKeys(),
        screenKey: appRouter().current.scene,
        listHeld: (hooks.host.getScene(SCENES.achievementToast) as { listHeld?: boolean } | null)?.listHeld === true,
      }),
    onPage: (direction) => scrollMain(direction * (scroller()?.clientHeight ?? 400) * PAGE),
    // LB / RB: the narrow layout's tabs (Pool, Deck, From your games); the wide layout's deck rail has two.
    onTab: (direction) => hooks.actions()?.stepTabs(direction),
    // A field with the caret keeps the stick's scroll to itself, as it keeps the keys.
    onScroll: (_dx, dy) => {
      if (!isTextEntry(deepActiveElement())) scrollMain(dy);
    },
    onHomeEnd: (edge) => scrollMain(edge === "home" ? -1e9 : 1e9),
  };
}
