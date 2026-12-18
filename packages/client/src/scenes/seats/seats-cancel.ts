/**
 * What B / Escape does on Take your seats, one step at a time: shut an open sheet or tip, then the open team bubble (focus
 * stays on its toggle, so the pad never leaves the screen), then from the list return to the filters, then close an opened
 * pack, then back out. Each step answers whether it was taken; the first that was ends the press.
 */
import { areaOf, type FocusAreas } from "../../view/focus-areas.js";
import type { SeatsState } from "./seats-state.js";

/** The stops inside the open team bubble: its toggle and the seat cards it shows. */
export const TEAM_STOP = /^(team-toggle|seat:\d+|seat-clear:.*|seat-details-toggle|clear-seat)$/;

/**
 * Shuts the team bubble. Keyboard or pad focus that was on one of its stops (a seat card is about to leave the route)
 * is handed to the toggle: `pendingFocus` is applied by the scene once the rebuilt page has installed its stops.
 */
export function shutTeam(st: SeatsState, focused: string | null): void {
  st.teamOpen = false;
  if (focused !== null && TEAM_STOP.test(focused)) st.pendingFocus = "team-toggle";
}

export interface CancelDeps {
  readonly st: SeatsState;
  readonly focused: string | null;
  readonly areas: FocusAreas;
  readonly rebuild: () => void;
  /** B from the list: back to the filters, the list scrolled to its start. */
  readonly jumpToFilters: () => void;
  readonly drillOut: () => void;
  readonly back: () => void;
}

export function cancelSeats(deps: CancelDeps): void {
  const { st, focused } = deps;
  if (st.decksKey !== null) {
    st.decksKey = null;
    deps.rebuild();
  } else if (st.tinkerer !== null) {
    st.tinkerer = null;
    deps.rebuild();
  } else if (st.tipAspect !== null) {
    st.tipAspect = null;
    deps.rebuild();
  } else if (st.teamOpen && focused !== null && TEAM_STOP.test(focused)) {
    shutTeam(st, focused);
    deps.rebuild();
  } else if (areaOf(focused, deps.areas) === "list") deps.jumpToFilters();
  else if (st.drill.packId !== null) deps.drillOut();
  else deps.back();
}
