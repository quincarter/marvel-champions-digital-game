/**
 * The Account page's "Your data" state (issue #1159): the export under way, and a picked save file while the player
 * chooses what of it to add. Page state only; the saves themselves stay in their databases.
 */
import type { SavedPack } from "../../save-data/saved-packs.js";
import type { SaveFile } from "../../save-data/save-file.js";
import type { PastGameResult } from "../../view/past-games-model.js";
import type { SaveDataStatus } from "../../view/save-data-model.js";
import { AccountMoveState } from "./account-move.state.js";
import { AccountMethodsState } from "./account-methods.state.js";

export interface AccountSaveCounts {
  readonly games: number;
  readonly campaigns: number;
  readonly decks: number;
}

/** One of the file's games, as the checklist lists it. */
export interface AccountFileGame {
  readonly id: string;
  /** "Rhino · Spider-Man", or null when the save has no setup to name it by. */
  readonly name: string | null;
  /** Null for a game still being played. */
  readonly result: PastGameResult | null;
  readonly updatedAt: number;
  /** Already on this device: shown, never picked. */
  readonly here: boolean;
}

export interface AccountImportState {
  readonly file: SaveFile;
  readonly inFile: AccountSaveCounts;
  readonly here: AccountSaveCounts;
  /** Newest first. */
  readonly games: readonly AccountFileGame[];
  step: "preview" | "pick" | "replace";
  /** What a replace would delete, counted after a sync, and the token that says the player was shown it. */
  asked: { readonly deletes: AccountSaveCounts; readonly shown: string } | null;
  picked: ReadonlySet<string>;
}

export class AccountDataState {
  /** What is running: the export, the file picker (and reading its file), the adding or the replacing. */
  busy: "export" | "pick" | "add" | "replace" | null = null;
  status: SaveDataStatus | { readonly tone: "info"; readonly text: string } | null = null;
  /** An export the share sheet refused because its press was too old: the next press hands out this file at once. */
  held: { readonly file: SaveFile; readonly unsynced: boolean } | null = null;
  importing: AccountImportState | null = null;
  /** Set once an add or a replace may be writing: from here it can't be left. */
  writing = false;
  /** The mods the last imported file lists and this device lacks. */
  missingMods: readonly SavedPack[] = [];
  /** Where the focus goes once the next step is drawn (the first of these that is a stop). */
  landing: { readonly focus: readonly string[]; readonly reveal: boolean | "methods" | "move" } | null = null;
  /** "Ways to sign in" and "Cloud space used". */
  readonly methods = new AccountMethodsState();
  /** "Move to another account". */
  readonly move = new AccountMoveState();
}
