/** One platform or device chip of the removal sheet: its words, how many games it covers and whether it is chosen. */
export interface PastGamesRemoveChip {
  readonly value: string;
  readonly label: string;
  readonly count: number;
  readonly selected: boolean;
}

/** A row of chips (Platform, Device) with its heading. */
export interface PastGamesRemoveGroup {
  readonly id: "platform" | "device";
  readonly label: string;
  readonly chips: readonly PastGamesRemoveChip[];
}

/** The sheet's date range: the two day fields and the presets that fill "to". */
export interface PastGamesRemoveDates {
  readonly label: string;
  readonly fromLabel: string;
  readonly toLabel: string;
  /** "2026-12-09" or "". */
  readonly from: string;
  readonly to: string;
  readonly presets: readonly { readonly days: number; readonly label: string; readonly selected: boolean }[];
}

/** Everything the removal sheet shows; the client builds it (`scenes/past-games/past-games-removal.ts`). */
export interface PastGamesRemoveModel {
  /** One game ("Remove this game?") or several ("Remove games"): several adds the filters and the live preview. */
  readonly mode: "one" | "many";
  readonly heading: string;
  /** The warning: it also leaves stats and every synced device. */
  readonly body: string;
  readonly groups: readonly PastGamesRemoveGroup[];
  /** Absent for one game. */
  readonly dates: PastGamesRemoveDates | null;
  /** "12 games, 5 wins" (or what to do first); "" for one game. */
  readonly preview: string;
  readonly cancelLabel: string;
  readonly confirmLabel: string;
  /** Nothing to remove yet, or it is running. */
  readonly confirmDisabled: boolean;
  readonly busy: boolean;
  /** Why the last try failed, or "". */
  readonly error: string;
}

export interface McPastGamesRemoveProps {
  readonly model: PastGamesRemoveModel | null;
}
