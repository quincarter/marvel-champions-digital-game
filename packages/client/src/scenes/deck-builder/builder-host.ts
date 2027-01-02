/** What the builder's action handlers ask of the screen that owns them. */
import type { Deck } from "@mc/content";
import type { ScreenHost } from "../../services/screen-host.js";
import type { BuilderState } from "./builder-state.js";

export interface BuilderHost {
  readonly state: BuilderState;
  /** The screen: launches the sheets over it, leaves it for another, and says whether it is still up. */
  readonly screen: ScreenHost;
  /** Sets the page from the state again. */
  compose(): void;
  /** The pool list goes back to its top (a new search, filter or sort). */
  resetPool(): void;
  /** Every list goes back to its top: a whole new deck was loaded (issue #1150), so its status and aspects show first. */
  resetScrolls(): void;
  /** The focus route puts its ring on `key` (after the page has drawn it). */
  focusKey(key: string): void;
  /** True from the wide layout's width up: three columns. */
  isWide(): boolean;
  /** Something drawn over the builder owns the keys and the pad: Inspect, the cheat sheet, the pack picker. */
  overlayUp(): boolean;
  /** Opens Inspect on a card (once: a hold that also taps would open it twice). */
  inspect(cardId: string, face: { readonly kind: string; readonly printing?: string } | null): void;
  /** The deck as it stands changed. */
  setDeck(deck: Deck): void;
  /** Reads what the open deck's record could carry on (`BuilderState.recordFacts`); nothing for a deck that is no copy. */
  readRecordFacts(): void;
  /** From your games is on screen: its narrow tab, or the wide rail's second tab. */
  showsGames(): boolean;
  /** Keeps the pool's sort, filters and view for the next visit. */
  rememberView(): void;
}
