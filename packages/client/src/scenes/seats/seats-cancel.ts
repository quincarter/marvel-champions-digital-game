/**
 * What B / Escape does on Take your seats, one step at a time: shut an open sheet or tip, then the open team bubble (focus
 * stays on its toggle, so the pad never leaves the screen), then from the list return to the filters, then close an opened
 * pack, then back out. Each step answers whether it was taken; the first that was ends the press.
 */
import { areaOf, type FocusAreas } from "../../view/focus-areas.js";
import type { SeatsState } from "./seats-state.js";

/** The stops inside the open team bubble: its toggle and the seat cards it shows. */
const TEAM_STOP = /^(team-toggle|seat:\d+|seat-clear:.*|seat-details-toggle|clear-seat)$/;

export interface CancelDeps {
  readonly st: SeatsState;
  readonly focused: string | null;
  readonly areas: FocusAreas;
  readonly rebuild: () => void;
  /** Focus goes to the key once the rebuilt page has drawn it. */
  readonly focusAfterRender: (key: string) => void;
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
  } else if (st.tipAspect !== null) {
    st.tipAspect = null;
    deps.rebuild();
  } else if (st.teamOpen && focused !== null && TEAM_STOP.test(focused)) {
    st.teamOpen = false;
    deps.rebuild();
    deps.focusAfterRender("team-toggle");
  } else if (areaOf(focused, deps.areas) === "list") deps.jumpToFilters();
  else if (st.drill.packId !== null) deps.drillOut();
  else deps.back();
}
