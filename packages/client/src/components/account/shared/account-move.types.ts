/** The models of "Move to another account": every word already translated. */

export type AccountMoveAction =
  | "open"
  | "next"
  | "back"
  | "backup"
  | "start"
  | "deliver"
  | "cancel"
  | "remove"
  | "keep"
  | "select-all"
  | "select-none";

export interface AccountMoveButton {
  readonly action: AccountMoveAction;
  readonly label: string;
  readonly primary?: boolean;
  readonly disabled?: boolean;
}

export interface AccountMoveStatus {
  readonly tone: "info" | "ok" | "error";
  readonly text: string;
}

/** A heading, what to say and what can be done: the entry, the review and every state of a move under way. */
export interface AccountMovePanelModel {
  readonly heading: string | null;
  readonly lines: readonly string[];
  readonly buttons: readonly AccountMoveButton[];
  readonly status: AccountMoveStatus | null;
}

export interface AccountMoveChip {
  readonly value: string;
  readonly label: string;
  readonly count: number;
  readonly selected: boolean;
}

export interface AccountMoveRow {
  /** "game:<id>", "campaign:<id>", "deck:<id>". */
  readonly key: string;
  readonly name: string;
  readonly meta: string;
  readonly checked: boolean;
  /** Comes with a picked campaign: ticked and not a choice. */
  readonly locked: boolean;
}

export interface AccountMovePickModel {
  readonly heading: string;
  readonly note: string;
  /** "Reading your saves…" until the items are in. */
  readonly loading: string | null;
  readonly groups: readonly {
    readonly id: "platform" | "device";
    readonly label: string;
    readonly chips: readonly AccountMoveChip[];
  }[];
  readonly dates: {
    readonly label: string;
    readonly fromLabel: string;
    readonly toLabel: string;
    readonly from: string;
    readonly to: string;
    readonly presets: readonly { readonly days: number; readonly label: string; readonly selected: boolean }[];
  } | null;
  readonly sections: readonly {
    readonly heading: string;
    readonly rows: readonly AccountMoveRow[];
    /** Said when the section has no rows. */
    readonly empty: string;
  }[];
  readonly count: string;
  readonly selectAll: string;
  readonly selectNone: string;
  readonly next: AccountMoveButton;
  readonly cancel: string;
  readonly status: AccountMoveStatus | null;
}
