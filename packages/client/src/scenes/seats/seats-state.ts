/** The state of Take your seats the scene and its presses share: the draft and the choices the player made on this screen. */
import type { CoreAspect } from "@mc/content";
import { loadRecommendedCollapsed } from "../../view/seat-prefs.js";
import type { SetupDraft } from "../../view/setup-draft.js";
import { ALL_PACKS, type ShelfDrillState } from "../../view/shelf-drill.js";
import { loadShelfFolds } from "../../view/shelf-folds.js";
import { SeatsBook } from "./seats-book.js";
import type { SeatsSearch } from "./seats-search.js";

/**
 * The Tinkerer sheet (#1558): the hero and aspects it is about, and why it is up.
 * - `none`: the roll seated nothing because the player has no deck for it (Create deck, Import deck).
 * - `owned`: the player has a deck for the roll, but the roster's filters hide it or it can't take the seat.
 * - `arrived`: the deck just built or imported for the seat can't take it.
 */
export interface TinkererSheetState {
  readonly kind: "none" | "owned" | "arrived";
  readonly identityCardId: string;
  readonly aspects: readonly CoreAspect[];
  /** `owned` / `arrived`: the deck the sheet is about, and its name. */
  readonly deckId?: string;
  readonly deckName?: string;
  /** Why that deck can't take the seat, in words; null when it could (only the filters hide it, or it can be unlocked). */
  readonly reason?: string | null;
  /** That deck is legal for the table (Use this deck seats it, or opens its unlock); false offers Edit deck instead. */
  readonly usable?: boolean;
  /** A Reroll found nothing else the roster allows: the same roll came back. */
  readonly onlyRoll?: boolean;
}

export class SeatsState {
  draft!: SetupDraft;
  readonly book = new SeatsBook();
  search!: SeatsSearch;
  /** Narrow only: the active seat's details are open, and the search field is shown. Shut by default. */
  detailsOpen = false;
  /**
   * Wide only: the team bubble is open, showing the four seat cards (#1096). Shut on arrival; shut again by its toggle, by
   * choosing a seat, or once the fourth hero is seated.
   */
  teamOpen = false;
  /** A stop to focus once the next rebuild has installed its route (the scene reads and clears it); null for none. */
  pendingFocus: string | null = null;
  searchOpen = false;
  drill: ShelfDrillState = ALL_PACKS;
  /** The aspect whose tip is open, if any. */
  tipAspect: CoreAspect | null = null;
  /** The hero whose decks the Pick a deck sheet lists (its group key), while it is open. */
  decksKey: string | null = null;
  /** What the Tinkerer sheet says (#1558), while it is open. */
  tinkerer: TinkererSheetState | null = null;
  /** `null` until the player chooses; then remembered across visits (`view/seat-prefs.ts`). */
  recCollapsed: boolean | null = loadRecommendedCollapsed();
  /** The pack shelves folded to their header, remembered across visits (#753). */
  folded: ReadonlySet<string> = loadShelfFolds("seats");
  /** The deck under the pointer or under keyboard focus, whose reason the detail panel spells out. */
  hoverDeckId: string | null = null;
  focusDeckId: string | null = null;
}
