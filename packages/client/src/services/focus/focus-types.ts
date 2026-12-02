/** A page's focus stops and handlers: what a page hands the `FocusService` (`focus-service.ts`) with `register`. */
import type { Box } from "./focus-ring.js";

export interface FocusStop {
  readonly id: string;
  /** The control: its box is where the ring goes and what arrows measure from. */
  readonly element: HTMLElement;
  /** What Enter does. A control that cannot be used right now does nothing, exactly as a tap on it does. */
  readonly activate?: () => void;
  /** Drawn but unusable right now: still a stop, so focus does not jump as it comes and goes. */
  readonly disabled?: boolean;
  /** What Inspect does, where the stop shows a card. */
  readonly inspect?: () => void;
  /** A slider: Left and Right step it instead of moving focus. */
  readonly adjust?: (direction: -1 | 1) => void;
  /** A stop with a cursor of its own: return false at its edge and the arrow moves focus as usual. */
  readonly steer?: (direction: "up" | "down" | "left" | "right") => boolean;
  /** The ring sits this many pixels inside the control (a bar that spans the window, so the ring stays on screen). */
  readonly inset?: number;
  /** The scrolling region the stop is seen through: while the stop lies wholly outside it the ring hides. */
  readonly view?: () => Box;
  /** Where the stop is when it is not its element's own box (a card in a virtual grid, whose row may not be drawn yet). */
  readonly box?: () => Box;
  /** Brings the stop on screen (a virtual grid scrolls its row in) before the ring is drawn on it. */
  readonly ensureVisible?: () => void;
}

/** What a page asks of the service beyond its stops (the options of `FocusRoute`, for the ones a page uses). */
export interface FocusHandlers {
  /** Escape or B. Without one it just drops the ring. */
  readonly onCancel?: () => void;
  readonly onPage?: (direction: 1 | -1) => void;
  readonly onHomeEnd?: (edge: "home" | "end") => void;
  /** True while something above the page (a sheet, a text field) owns the keyboard and pad. */
  readonly blocked?: () => boolean;
  /** True while something above the page answers the pad though it leaves the page its keys (a pop-up from the top row). */
  readonly padHeld?: () => boolean;
  /** The key of the primary stop right now (Start, Continue), pressed by Enter with nothing focused. */
  readonly primary?: () => string | null;
  /** An arrow that finds nothing in its cone goes to the nearest stop strictly that way. */
  readonly reachAcross?: boolean;
  readonly onFocusChange?: (id: string | null) => void;
  /** The route's order, by id (the screen states it; document order is only the default). Stops not listed are not on the route. */
  readonly order?: readonly string[];
  /** Stops that Down from the top bar's buttons (ids starting `chrome:`) never lands on. */
  readonly notBelowChrome?: readonly string[];
  /** A bar across the screen above the top row: Up that would land on it goes to the top-row button nearest instead. */
  readonly barAboveChrome?: string;
  /** X / G: one extra toggle. */
  readonly onToggle?: () => void;
  /** View / Select and the Peek key. */
  readonly onView?: () => void;
  /** R3 and the Expand key. */
  readonly onExpand?: () => void;
  /** Menu / Start: without one it presses the primary stop, as Enter does with nothing focused. */
  readonly onPause?: () => void;
  /** The right stick, as pixels to scroll (positive down) a frame at a time. */
  readonly onScroll?: (dx: number, dy: number, dtMs: number) => void;
  /** LB / RB on a pad, and the zone keys (R / F, P / ; and [ / ]): a screen with tabs steps them. Without one the pad pages instead. */
  readonly onTab?: (direction: 1 | -1) => void;
  /** LT / RT pressed on a pad. */
  readonly onTrigger?: (trigger: "lt" | "rt") => void;
  /** Inspect (Y, E / O) with no stop that inspects focused: true when the page took it. */
  readonly onInspect?: () => boolean;
  /** Hold Inspect (Y, or E / O): true when the hold starts, false when it ends; a tap still inspects (`inspect-zoom.ts`). */
  readonly onInspectZoom?: (zooming: boolean) => void;
  /** False while the zoom is switched off (Card hover size "off"): a hold is then a tap. */
  readonly zoomEnabled?: () => boolean;
}
