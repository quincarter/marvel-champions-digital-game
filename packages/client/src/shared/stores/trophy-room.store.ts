/**
 * The Trophy Room's screen state as a store: the sort and the open families (read at each visit, saved on each change), the
 * folded filters, the open achievement sheet and the rows last drawn, with one revision signal so the routed page draws
 * again when any of it changed (`RevisionStore`).
 */
import { trophyRoomView } from "../../platform/trophy-room-view.js";
import type { TrophyRow, TrophyView } from "../../view/trophy-room-model.js";
import { RevisionStore } from "./revision-store.js";

export class TrophyRoomState {
  /** The sort and the open families. */
  view: TrophyView = trophyRoomView();
  /** The sort chips are showing; folded at each visit. */
  filtersOpen = false;
  /** The search field's text (#1408): not kept between visits. */
  query = "";
  /** The achievement whose sheet is open (its id, so a redraw that re-sorts the list keeps it), or null. */
  open: string | null = null;
  /** The row that had focus, to give it back when the sheet closes. */
  lastRow: string | null = null;
  /** The sheet was opened from the focus (its row had it), so closing it gives focus back; a tap leaves none. */
  focusOnClose = false;
  /** The rows the last draw listed: the focus walks, pages and jumps over them. */
  rows: readonly TrophyRow[] = [];
}

export class TrophyRoomStore extends RevisionStore<TrophyRoomState> {
  constructor(st: TrophyRoomState = new TrophyRoomState()) {
    super(st);
  }
}
