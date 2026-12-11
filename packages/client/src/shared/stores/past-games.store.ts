/**
 * Past games' screen state as a store: the saves read, the rows drawn, the filter, the search text, the game picked, what
 * is running and what the foot says, with one revision signal so the routed page draws again when any of it changed
 * (`RevisionStore`).
 *
 * The filter, the search text, the game picked and where the list was left outlive a visit (`pastGamesKept`, as the scene
 * kept them across visits): a replay's Exit, or Back from Stats and in again, finds the list as it was. A visit that names
 * a game (a stats record's "View game") resets them to show everything with that game picked.
 */
import type { AnyCard } from "@mc/content";
import type { SaveMeta } from "../../engine/game-storage.js";
import type { Busy } from "../../scenes/past-games/past-games-page-model.js";
import type { PastGamesRemoval } from "../../scenes/past-games/past-games-removal.js";
import type { PastGameFilter, PastGameRow } from "../../view/past-games-model.js";
import { RevisionStore } from "./revision-store.js";

/** What a visit leaves for the next. */
export interface PastGamesKept {
  filter: PastGameFilter;
  query: string;
  /** Where the list was left. */
  listTop: number;
  /** The game whose details show (the side panel), or whose popup is open (a phone); null for none. */
  selectedId: string | null;
}

export const pastGamesKept: PastGamesKept = { filter: "all", query: "", listTop: 0, selectedId: null };

/** How Past games was opened: the part of the scene's data the state reads. */
export interface PastGamesOpening {
  readonly gameId?: string;
  readonly from?: string;
  readonly backData?: object;
}

export class PastGamesState {
  /** Every save on the device, or null while they are read. */
  saves: readonly SaveMeta[] | null = null;
  /** The games the last draw listed. */
  rows: readonly PastGameRow[] = [];
  /** The card records the pictures stand for (an Inspect of a card whose pack is gone). */
  records = new Map<string, AnyCard>();
  /** The game to scroll to the middle of the list once its row exists. */
  revealId: string | null = null;
  /** Where Back goes: a screen that sent the player here. Cleared by Back, so a visit from the Title is not sent there. */
  backTo: { readonly from: string; readonly backData: object } | null = null;
  busy: Busy | null = null;
  status: { readonly text: string; readonly until: number } | null = null;
  /** A phone's popup is up (as the last draw built it). */
  popupOpen = false;
  /** The list reads from its top on the next draw (a new filter or search). */
  listFromTop = false;
  /** Back has started the fade out: no action starts. */
  leaving = false;
  /** A replay is going onto the board: the page no longer lays itself out again on a resize. */
  resizeStopped = false;
  /** The "Remove from history" sheet (#1159) while it is up: one game's question, or the filters of several. */
  removal: PastGamesRemoval | null = null;
  /**
   * Every game id the campaign logs hold (read with the saves), or null while unread: a campaign game whose result no log
   * holds is not offered for removal (`removableRowsOf`).
   */
  folded: ReadonlySet<string> | null = null;
  /** The key of the stop the focus is on. */
  focusKey: string | null = null;

  readonly kept: PastGamesKept;

  constructor(opening: PastGamesOpening = {}, kept: PastGamesKept = pastGamesKept) {
    this.kept = kept;
    if (opening.gameId) {
      kept.selectedId = opening.gameId;
      this.revealId = opening.gameId;
      // The record's game may be under the current filter or search: show everything.
      kept.filter = "all";
      kept.query = "";
      kept.listTop = 0;
      this.listFromTop = true;
    }
    // Only a visit that says where it came from returns there: a later visit without `from` (from the Title, or back from a
    // replay watched from here) must not keep a Stats return (code review, #917).
    this.backTo = opening.from ? { from: opening.from, backData: opening.backData ?? {} } : null;
  }

  get filter(): PastGameFilter {
    return this.kept.filter;
  }
  get query(): string {
    return this.kept.query;
  }
  get selectedId(): string | null {
    return this.kept.selectedId;
  }
}

export class PastGamesStore extends RevisionStore<PastGamesState> {
  constructor(st: PastGamesState = new PastGamesState()) {
    super(st);
  }
}
