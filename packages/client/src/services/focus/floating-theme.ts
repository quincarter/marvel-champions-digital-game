/**
 * The dark mode button where it floats alone at the top of a routed page (#735; `view/chrome-stops.ts#floatingThemeStopOf`
 * on the scenes' route): drawn by the chrome layer (`dom/chrome-layer.ts`) while the rest of the top row is hidden. It is
 * no stop on the page's route (Tab and the page's own walk never reach it), but Up from a stop with nothing above it goes
 * there, and Down from it goes back (`FocusService`).
 */
import { chromeButton } from "../../ui/chrome-state.js";
import type { FocusStop } from "./focus-service.js";
import type { Box } from "./focus-ring.js";
import { elementBox, overlaps } from "./focus-geometry.js";

export const FLOATING_THEME_STOP = "chrome:theme";

/** The floating dark mode button as a stop, or null while it is hidden or sits in the shown top row. */
export function floatingThemeStop(doc: Document): FocusStop | null {
  // With the note shown the row is up, and the theme button sits in it (a screen with the whole row has it as its own).
  if (chromeButton("music").rect !== null || chromeButton("theme").rect === null) return null;
  const tab = doc.querySelector("mc-chrome-layer")?.shadowRoot?.querySelector<HTMLElement>("mc-theme-tab");
  if (!tab) return null;
  // The tab answers a click as a tap (`mc-pressed`, the theme toggle).
  return { id: FLOATING_THEME_STOP, element: tab, activate: () => tab.click() };
}

/** An arrow's walk: the route's stops and ids, with the floating button on it while the focus is there. */
export interface FloatingWalk {
  readonly floating: FocusStop | null;
  readonly on: boolean;
  readonly stops: readonly FocusStop[];
  readonly ids: readonly string[];
}

/** The `FocusService`'s side of the floating button: where it is, the walk with it, and Up to it and Down back. */
export class FloatingThemeWalk {
  /** The stop Up left for the button: Down from the button goes back to it. */
  #from: string | null = null;
  readonly #read: () => FocusStop | null;
  readonly #boxOf: (stop: FocusStop) => Box;

  constructor(read: () => FocusStop | null, boxOf: (stop: FocusStop) => Box) {
    this.#read = read;
    this.#boxOf = boxOf;
  }

  /** The button when `id` names it (it is off the route, so the route's own lookup misses it). */
  stopOf(id: string): FocusStop | undefined {
    const floating = this.#read();
    return floating?.id === id ? floating : undefined;
  }

  /** The button while it is drawn and no stop of the page is it or over it (a screen with the whole top row owns it). */
  #over(stops: readonly FocusStop[]): FocusStop | null {
    const floating = this.#read();
    if (!floating || stops.some((stop) => stop.id === floating.id)) return null;
    const box = elementBox(floating.element);
    if (box.width === 0 && box.height === 0) return null;
    return stops.some((stop) => overlaps(this.#boxOf(stop), box)) ? null : floating;
  }

  /** The walk for an arrow from `focus`: from the button, every arrow steps over the route with it on. */
  walk(direction: string, focus: string | null, stops: readonly FocusStop[]): FloatingWalk {
    const ids = stops.map((stop) => stop.id);
    const floating = direction === "up" || (focus !== null && !ids.includes(focus)) ? this.#over(stops) : null;
    const on = floating !== null && focus === floating.id;
    return on
      ? { floating, on, stops: [...stops, floating], ids: [...ids, floating.id] }
      : { floating, on, stops, ids };
  }

  /**
   * Up from a stop with nothing above it (`next` is still `focus`) reaches the button, and Down from it goes back to that
   * stop (#735), so a walk down the page picks up where it left off. Null: the spatial step stands.
   */
  jump(
    direction: string,
    focus: string | null,
    next: string | null,
    routeIds: readonly string[],
    walk: FloatingWalk,
  ): string | null {
    if (direction === "up" && walk.floating && !walk.on && focus !== null && next === focus) {
      this.#from = focus;
      return walk.floating.id;
    }
    const back = this.#from;
    if (direction === "down" && walk.on && back !== null && routeIds.includes(back)) {
      this.#from = null;
      return back;
    }
    return null;
  }
}
