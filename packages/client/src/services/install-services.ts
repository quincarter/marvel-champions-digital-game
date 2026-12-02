/**
 * Starts the Lit-side services for the shell (`router/mc-app.ts`): the focus service (stops, ring, keyboard, pad, Back) and
 * the hover service (the card popover in the DOM). Pages find the focus service through an event the shell answers
 * (`FocusStopsController`), so they name no global. One teardown stops both.
 */
import { CARDS_BY_ID } from "../content/pool.js";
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
): PageServices {
  // Card events and focus requests are heard on the outlet only: the Phaser-hosted panels (overlays) live elsewhere in the shell
  // and have their own hover popover and focus route, so a second popover must not open for them.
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
  return {
    focus,
    hover,
    dispose: () => {
      outlet.removeEventListener(FOCUS_SERVICE_EVENT, answer);
      outlet.removeEventListener(HOVER_SERVICE_EVENT, answerHover);
      stopFocus();
      stopHover();
      focus.destroy();
      hover.destroy();
    },
  };
}
