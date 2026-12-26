/**
 * The Inspect sheet's focus route over the page's own stops: Back (after a chip), the chips, the action buttons, the
 * rules link, then the side toggle, the expander and Close. Enter or A presses the focused one, or the primary button
 * with nothing focused; Left and Right belong to the card stepper while there is a list to step, so Up, Down and Tab do
 * the walking.
 */
import type { FocusRouteOptions } from "../focus-route.js";

export interface InspectRouteHost {
  /** The primary button's stop, or null when the sheet has none that can be pressed. */
  readonly primary: () => string | null;
  /** How many cards the arrows step through (0 or 1: none). */
  readonly listLength: () => number;
  readonly step: (direction: 1 | -1) => void;
  /** Steps the side toggle, where the sheet has one. */
  readonly stepSide: () => void;
  /** Escape or B: back to the card a chip led away from, else close. */
  readonly cancel: () => void;
}

export function inspectRouteOptions(host: InspectRouteHost): FocusRouteOptions {
  return {
    reachAcross: true,
    // Left and Right step the cards then, so Up and Down must reach every chip of a row.
    walkInOrder: () => host.listLength() >= 2,
    primary: host.primary,
    onCancel: host.cancel,
    // Start has no meaning here: it must not press Play by accident.
    onPause: () => undefined,
    onSideways: (step) => {
      if (host.listLength() < 2) return false;
      host.step(step);
      return true;
    },
    // The side toggle, whatever is focused.
    inspectsWholeScreen: true,
    onInspect: () => {
      host.stepSide();
      return true;
    },
  };
}

/** First in the walk: the way back from a chip's card (#1679), ahead of that card's own chips and buttons. */
const BACK = "back";

/** Last in the walk: what every sheet has, so a first Down or Tab lands on the sheet and never on the top bar. */
const CHROME_OF_THE_SHEET: ReadonlySet<string> = new Set(["side", "expand", "close"]);

export function inspectStopOrder(stops: Iterable<string>): readonly string[] {
  const keys = [...stops];
  return [
    ...keys.filter((key) => key === BACK),
    ...keys.filter((key) => key !== BACK && !CHROME_OF_THE_SHEET.has(key)),
    ...keys.filter((key) => CHROME_OF_THE_SHEET.has(key)),
  ];
}
