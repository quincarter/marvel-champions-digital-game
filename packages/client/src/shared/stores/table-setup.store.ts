/**
 * Set up the table's state as a store (`RevisionStore`): the draft and what the screen itself holds beyond it (the seed
 * field's text, the watch choice, which phone groups are open, whether it is dealing or leaving, the line under Deal), the
 * saved decks, and the last view model a press reads back. The flow (`scenes/table-setup/flow.ts`) writes it and says
 * `changed()`; the routed page draws it.
 */
import type { Deck } from "@mc/content";
import type { TableModel } from "../../scenes/table-setup/model.js";
import { liveWatchDefault } from "../../platform/live-watch.js";
import type { SetupDraft } from "../../view/setup-draft.js";
import { RevisionStore } from "./revision-store.js";

export class TableSetupState {
  draft: SetupDraft;
  saved: readonly Deck[] = [];
  seedText: string;
  /** "Let people watch this game" (#876): starts from the Always allow setting each visit; sent on the config at Deal it out. */
  watchable = liveWatchDefault();
  /** Dealing: the Deal button dims and Back waits. */
  starting = false;
  /** A screen change is under way: later presses do nothing. */
  leaving = false;
  /** The line under Deal (a seed error, a refusal), or empty. */
  status = "";
  /** What the last saved-combination save or load did (#1383), or empty; a change to the sets clears it. */
  comboNotice = "";
  /** The caret is in the seed field. */
  seedFocused = false;
  /** Which of the phone's groups are open, by group. */
  readonly openGroups = new Map<string, boolean>();
  /** The last view model drawn: what a press reads back (the sets a sheet lists, the players Deal seats). */
  model: TableModel | null = null;

  constructor(draft: SetupDraft) {
    this.draft = draft;
    this.seedText = String(draft.seed);
  }
}

export class TableSetupStore extends RevisionStore<TableSetupState> {}
