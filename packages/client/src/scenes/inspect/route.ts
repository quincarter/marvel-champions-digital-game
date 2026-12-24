/**
 * The Inspect sheet's focus route over the page's own stops: the chips, the action buttons, the rules link, then the side
 * toggle, the expander and Close. Enter or A presses the focused one, or the primary button with nothing focused; Left and
 * Right belong to the card stepper while there is a list to step, so Up, Down and Tab do the walking.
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
}

export function inspectRouteOptions(host: InspectRouteHost): FocusRouteOptions {
  return {
    reachAcross: true,
    primary: host.primary,
    // Start has no meaning here: it must not press Play by accident.
    onPause: () => undefined,
    onSideways: (step) => {
      if (host.listLength() < 2) return false;
      host.step(step);
      return true;
    },
    onInspect: () => {
      host.stepSide();
      return true;
    },
  };
}

/** Last in the walk: what every sheet has, so a first Down or Tab lands on the sheet and never on the top bar. */
const CHROME_OF_THE_SHEET: ReadonlySet<string> = new Set(["side", "expand", "close"]);

export function inspectStopOrder(stops: Iterable<string>): readonly string[] {
  const keys = [...stops];
  return [
    ...keys.filter((key) => !CHROME_OF_THE_SHEET.has(key)),
    ...keys.filter((key) => CHROME_OF_THE_SHEET.has(key)),
  ];
}
