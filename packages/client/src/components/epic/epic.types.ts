/**
 * Epic Multiplayer's sheet (issue #882, docs/live-game-rooms.md section 10): the contract of its elements. One overlay with the
 * pickers the lobby and the board need: `tables` (what my table may attack or thwart in other tables of its pod, then every
 * table with its status), `rename` (a table's name, the organizer) and `host` (who hosts a table, the organizer). The elements
 * raise the one `mc-epic` event; the scene turns each into a room call or an ordinary command, and the room or engine refuses
 * what it will not allow. Words arrive translated.
 *
 * Focus stops are keyed by the command and the thing it acts on (`epicRowKey`), never the row's place: a list that changes
 * under a finger cannot hand that finger's press to another table, person or character. Plus `done` and `rename-field`.
 */
import type { PictureSource } from "@mc/ui";

export const EPIC_EVENT = "mc-epic";

export type EpicEvent =
  /** A character's Attack or Thwart on a card in another table. */
  | { readonly type: "remote"; readonly rowKey: string; readonly characterId: string }
  /** A table's Watch (moves my watch to it). */
  | { readonly type: "watch"; readonly table: string }
  /** The organizer's Drop table. */
  | { readonly type: "drop"; readonly table: string }
  /** Who hosts `table`: a participant, or null for "take the host back". */
  | { readonly type: "host"; readonly table: string; readonly participant: string | null }
  /** The OK / Close button. */
  | { readonly type: "done" }
  /** A tap on the scrim, or Back: leaves without applying a rename. */
  | { readonly type: "close" };

/** A button in a row: its stop key (the `row:` key), its words and the event a tap raises. */
export interface EpicButtonModel {
  readonly stop: string;
  readonly label: string;
  readonly action: EpicEvent;
  readonly look: "primary" | "secondary";
  readonly disabled?: boolean;
}

/** One card in another table the engine lets my table reach, with a button per character that may use the power on it. */
export interface EpicReachModel {
  readonly key: string;
  readonly cardId: string;
  /** "Rhino (5)": the name and what is left on it. */
  readonly name: string;
  readonly tableName: string;
  readonly picture: PictureSource;
  /** Said in place of the buttons when no hero can use the power. */
  readonly noHero: string | null;
  readonly actions: readonly EpicButtonModel[];
}

export interface EpicTableModel {
  readonly id: string;
  /** "Table 2 · Playing · Round 3". */
  readonly status: string;
  /** "Pod A · Standard · 2 watching". */
  readonly info: string;
  readonly buttons: readonly EpicButtonModel[];
}

export interface EpicSheetModel {
  readonly kind: "tables" | "rename" | "host";
  readonly title: string;
  readonly doneLabel: string;
  /** The reach section (tables, my table has one), or null. */
  readonly reach: {
    readonly heading: string;
    readonly rows: readonly EpicReachModel[];
    readonly none: string | null;
  } | null;
  readonly tables: readonly EpicTableModel[];
  /** A note under the list (why a press was refused), or null. */
  readonly note: string | null;
  /** The host picker: the people who may host, or the words for nobody. */
  readonly people: readonly EpicButtonModel[];
  readonly hostNobody: string | null;
  /** The rename field: its value (the scene keeps the accepted text). */
  readonly rename: { readonly value: string; readonly label: string } | null;
}

declare global {
  interface FeatureEvents {
    [EPIC_EVENT]: EpicEvent;
  }
}
