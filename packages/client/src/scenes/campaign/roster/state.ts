/** What the Roster scene keeps between draws, and the pool's Team-Up pairs its strip and its recommendations read. */
import type { Deck } from "@mc/content";
import { currentCardsById, currentPoolKey } from "../../../content/pool.js";
import type { DeckSwap, KeptConflict } from "../../../view/name-conflicts.js";
import type { RosterModel } from "../../../view/campaign-roster-model.js";
import { pairCatalogOf, type SeatRecommendation } from "../../../view/seat-recommendations.js";
import type { CampaignRosterData } from "../routes.js";
import type { PickerSearch } from "./picker-search.js";
import type { SavedDecks } from "./saved-decks.js";

export interface RosterState {
  seats: (Deck | null)[];
  /** The player's saved decks, reset for every visit (`saved-decks.ts`). */
  readonly saved: SavedDecks;
  model: RosterModel | null;
  /** Galaxy's Most Wanted's Balanced house rule, as chosen before this screen (issue #609); null for Normal. */
  balanced: CampaignRosterData["balanced"] | null;
  campaignId: string;
  expertCampaign: boolean;
  /** The house rules on for this run (pack ids): seeded from the "on by default" setting, changed here, locked once signed. */
  houseRules: readonly string[];
  /** The seat whose deck picker is open (1-based); null while closed. */
  pickerSeat: number | null;
  /** The picker's search: the text typed and the worker's ranking of the decks for it (`picker-search.ts`). */
  readonly search: PickerSearch;
  /** The open picker's recommendations, worked out once per seat line-up rather than on every keystroke. */
  pickerRecs: { readonly key: string; readonly recs: readonly SeatRecommendation[] } | null;
  signing: boolean;
  error: string | null;
  /** Cards replaced because they cannot be played beside another seat's hero, and cards kept as a resource. */
  swaps: readonly DeckSwap[];
  kept: readonly KeptConflict[];
}

let cached: { readonly key: string; readonly catalog: ReturnType<typeof pairCatalogOf> } | null = null;

/** The pool's Team-Up pairs, rebuilt when the loaded packs change, so a pack hero's team-up cards are known. */
export function rosterPairCatalog(): ReturnType<typeof pairCatalogOf> {
  const key = currentPoolKey();
  if (cached?.key !== key) cached = { key, catalog: pairCatalogOf(currentCardsById()) };
  return cached.catalog;
}
