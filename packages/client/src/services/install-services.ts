/**
 * Starts the Lit-side services for the shell (`router/mc-app.ts`): the focus service (stops, ring, keyboard, pad, Back) and
 * the hover service (the card popover in the DOM). Pages find the focus service through an event the shell answers
 * (`FocusStopsController`), so they name no global. One teardown stops both.
 */
import { CARDS_BY_ID } from "../content/pool.js";
import { hoverCardOf, hoverKindShown } from "../content/hover-card.js";
import { deepActiveElement } from "../dom/element-stops.js";
import { isTextEntry } from "../view/keyboard-intent.js";
import { appSession } from "../session.js";
import { floatingThemeStop } from "./focus/floating-theme.js";
import { FocusService } from "./focus/focus-service.js";
import { FOCUS_SERVICE_EVENT, type FocusServiceRequest } from "./focus/focus-stops.js";
import { HOVER_SERVICE_EVENT, HoverService, type HoverServiceRequest } from "./hover/hover-service.js";

export interface PageServices {
  readonly focus: FocusService;
  readonly hover: HoverService;
  readonly dispose: () => void;
}

export function installPageServices(
  shell: HTMLElement,
  win: Window = window,
  /** Whether a card popover may open over what is up now: false under a modal overlay (read from the scenes, not the DOM, so a shadow-root dialog counts). */
  allowed: () => boolean = () => true,
  /**
   * The panel layer the Phaser-hosted overlays mount in (`#mc-ui`), and when their card pictures get a DOM popover: while
   * the canvas is hidden under a routed page, where their own canvas popover cannot be seen (#1149).
   */
  overlays?: { readonly layer: HTMLElement; readonly allowed: () => boolean },
): PageServices {
  // Card events and focus requests are heard on the outlet only: the Phaser-hosted panels (overlays) live elsewhere in the
  // shell, with their own focus route, and their card pictures get the second popover below (`overlays`), never this one.
  const outlet = shell.querySelector<HTMLElement>("#mc-outlet") ?? shell;
  // The dark mode button floating alone above a page is reached by Up from the page's top (#735).
  const focus = new FocusService(undefined, () => floatingThemeStop(win.document));
  const hover = new HoverService({
    cardOf: (cardId) => CARDS_BY_ID.get(cardId),
    scale: () => appSession().settings.cardHoverScale,
    viewport: () => ({ width: win.innerWidth, height: win.innerHeight }),
    // No card popover while the caret is in a text field (typing a search), nor under a modal overlay.
    allowed: () => allowed() && !isTextEntry(deepActiveElement()),
  });
  if (__MC_TEST_HOOKS__) {
    (win as unknown as { __mcPageHover?: () => string | null }).__mcPageHover = () => hover.shownFor;
    (win as unknown as { __mcPageHoverPopover?: () => unknown }).__mcPageHoverPopover = () => hover.debugPopover;
  }
  const answer = (event: Event): void => {
    (event as FocusServiceRequest).service = focus;
    event.stopPropagation();
  };
  const answerHover = (event: Event): void => {
    (event as HoverServiceRequest).service = hover;
    event.stopPropagation();
  };
  outlet.addEventListener(FOCUS_SERVICE_EVENT, answer);
  outlet.addEventListener(HOVER_SERVICE_EVENT, answerHover);
  const stopFocus = focus.attach(win);
  const stopHover = hover.attach(outlet, win);
  // A second popover for the overlays: only one of the two hears a card, as an overlay's pictures are not in the outlet.
  const overlayHover = overlays
    ? new HoverService({
        // The same cards and settings as the canvas popover these panels had: a custom pack's cards, a game's own pool.
        cardOf: hoverCardOf,
        shows: (card) => hoverKindShown(card, appSession().settings),
        scale: () => appSession().settings.cardHoverScale,
        viewport: () => ({ width: win.innerWidth, height: win.innerHeight }),
        allowed: () => overlays.allowed() && !isTextEntry(deepActiveElement()),
        popoverClass: "mc-overlay-hover-popover",
        // The canvas popover these panels had showed their pictures at any size (the Rules card list's are ~256px).
        anySize: true,
      })
    : null;
  const stopOverlayHover = overlays && overlayHover ? overlayHover.attach(overlays.layer, win) : () => {};
  return {
    focus,
    hover,
    dispose: () => {
      outlet.removeEventListener(FOCUS_SERVICE_EVENT, answer);
      outlet.removeEventListener(HOVER_SERVICE_EVENT, answerHover);
      stopFocus();
      stopHover();
      stopOverlayHover();
      focus.destroy();
      hover.destroy();
      overlayHover?.destroy();
    },
  };
}
