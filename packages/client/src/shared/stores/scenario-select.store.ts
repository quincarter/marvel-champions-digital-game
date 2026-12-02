/**
 * Choose a scenario's state as a store (`RevisionStore`): the draft and the choices the player made on the screen (the open
 * box, the folded shelves, the open search and stages panel), what the loads answered (the results history), and what the
 * last draw derived that a press reads back (the entries by id, whether Choose heroes may continue). The flow
 * (`scenes/scenario-select/flow.ts`) writes it and says `changed()`; the routed page draws it.
 */
import type { Deck } from "@mc/content";
import type { ScenarioRecord } from "../../view/results-history.js";
import type { RosterEntry } from "../../view/civil-war-entry.js";
import type { SetupDraft } from "../../view/setup-draft.js";
import { loadShelfFolds } from "../../view/shelf-folds.js";
import { ALL_PACKS, type ShelfDrillState } from "../../view/shelf-drill.js";
import { RevisionStore } from "./revision-store.js";

export class ScenarioSelectState {
  draft: SetupDraft;
  /** Decks Take your seats should know before its own list loads (Decks & Collection's "Play this deck"). */
  seedDecks: readonly Deck[];
  /** Whether the phone's stages panel is open. Shut on arrival: it is reading, not choosing, and it crowds a small screen. */
  stagesOpen = false;
  /** Narrow only: whether the search field is shown. Off on arrival: the roster gets the row. */
  searchOpen = false;
  drill: ShelfDrillState = ALL_PACKS;
  /** The shelves folded to their header, remembered across visits (#753). */
  folded: ReadonlySet<string> = loadShelfFolds("scenario-select");
  /** A scenario a Random just picked: scrolled to once the draw that shows its shelf has settled. */
  revealId: string | null = null;
  history: ReadonlyMap<string, ScenarioRecord> = new Map();
  /** A screen change is under way (Back, Choose heroes): later presses do nothing. */
  leaving = false;
  /** Set by each draw: the entries shown, by id. */
  entries: ReadonlyMap<string, RosterEntry> = new Map();
  /** Set by each draw: each tile's shelf, by focus key. */
  rowOfKey: ReadonlyMap<string, { readonly shelfId: string; readonly itemIndex: number }> = new Map();
  /** Set by each draw: whether "Choose heroes" may go on (a scenario is picked and shown). */
  canContinue = false;
  /** Set by each draw: the chips are folded behind the Filters button. */
  chipsFolded = false;
  /** Set by each draw: the record line under the stages, for the e2e hook. */
  recordText = "";

  constructor(draft: SetupDraft, seedDecks: readonly Deck[] = []) {
    this.draft = draft;
    this.seedDecks = seedDecks;
  }

  /** False on a fresh New game until the player taps a villain (`SetupDraft.scenarioPicked`). */
  get picked(): boolean {
    return this.draft.scenarioPicked !== false;
  }
}

export class ScenarioSelectStore extends RevisionStore<ScenarioSelectState> {}
