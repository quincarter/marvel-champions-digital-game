import type { PastGameAction, PastGameFilter } from "../../../view/past-games-model.js";

/**
 * Everything Past games' elements say to the scene: one `mc-past-games` event (bubbles and composed) whose `detail` is
 * one of these, so the region guard (`GUARDED_EVENTS`) holds the lot back while the scene is not taking input. (The
 * search field's own `mc-search` and `mc-search-focus` pass through as they are: they are guarded already.)
 */
export const PAST_GAMES_EVENT = "mc-past-games";

export type PastGamesEventDetail =
  /** Back to the screen that opened this one. */
  | { readonly type: "back" }
  /** "Open a replay file". */
  | { readonly type: "open-file" }
  /** "Export for MC Tracker (CSV)": the games the list shows now. */
  | { readonly type: "export-tracker" }
  /** A filter tab. */
  | { readonly type: "filter"; readonly filter: PastGameFilter }
  /** A tap on a game's row: its details show. */
  | { readonly type: "select"; readonly id: string }
  /** The phone popup's close button (or its scrim). */
  | { readonly type: "close" }
  /** One of a game's four actions. */
  | { readonly type: "action"; readonly id: string; readonly action: PastGameAction }
  /** "Remove games...": opens the sheet that picks games to delete from the history (#1159). */
  | { readonly type: "remove-open" }
  /** A platform or device chip in the removal sheet. */
  | { readonly type: "remove-toggle"; readonly group: "platform" | "device"; readonly value: string }
  /** A day typed in the removal sheet's From or To field ("" clears it). */
  | { readonly type: "remove-day"; readonly edge: "from" | "to"; readonly day: string }
  /** A preset: games started more than `days` days ago. */
  | { readonly type: "remove-older"; readonly days: number }
  /** Remove: delete the games the sheet says. */
  | { readonly type: "remove-confirm" }
  /** Cancel (or a tap on the scrim). */
  | { readonly type: "remove-cancel" };

export function pastGamesEvent(detail: PastGamesEventDetail): CustomEvent<PastGamesEventDetail> {
  return new CustomEvent<PastGamesEventDetail>(PAST_GAMES_EVENT, { detail, bubbles: true, composed: true });
}

declare global {
  interface HTMLElementEventMap {
    "mc-past-games": CustomEvent<PastGamesEventDetail>;
  }
}

declare global {
  interface FeatureEvents {
    [PAST_GAMES_EVENT]: PastGamesEventDetail;
  }
}
