/** The Account page's state for "Move to another account" (issue #1159). The parcel itself lives in the service. */
import type { MovableItem, MoveState } from "../../account-move/account-move.types.js";
import type { SaveDataStatus } from "../../view/save-data-model.js";

/** The Past games removal filters, which narrow the games shown (campaigns and decks are never narrowed). */
export interface AccountMoveFilters {
  platforms: ReadonlySet<string>;
  devices: ReadonlySet<string>;
  /** "2026-12-09" or "". */
  from: string;
  to: string;
  /** The "older than" preset in force (its days), or null once a day was typed. */
  older: number | null;
}

export const noMoveFilters = (): AccountMoveFilters => ({
  platforms: new Set(),
  devices: new Set(),
  from: "",
  to: "",
  older: null,
});

export class AccountMoveState {
  /** What the service said last; null until it is read, and then nothing of the feature is drawn. */
  state: MoveState | null = null;
  /** The status and account `state` was read for. */
  readFor: string | null = null;
  /** Picking what moves, then reviewing it; null for neither. */
  step: "pick" | "review" | null = null;
  /** Null while they are read. */
  items: readonly MovableItem[] | null = null;
  /** Each game's name from its setup, by id. */
  names: ReadonlyMap<string, string> = new Map();
  /** "game:<id>", "campaign:<id>", "deck:<id>". */
  picked: ReadonlySet<string> = new Set();
  filters: AccountMoveFilters = noMoveFilters();
  busy: "load" | "backup" | "start" | "deliver" | "remove" | "keep" | "cancel" | null = null;
  status: SaveDataStatus | { readonly tone: "info"; readonly text: string } | null = null;
  /** "Remove the moved games?" is up. */
  confirmRemove = false;
  /** "Drop what was set aside?" is up, asked for by this button. */
  confirmDrop: "cancel" | "keep" | null = null;
}
