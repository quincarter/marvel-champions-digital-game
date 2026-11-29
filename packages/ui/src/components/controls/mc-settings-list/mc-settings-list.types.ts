import type { McSegmentOption } from "../mc-segments/mc-segments.types.js";

/** A group heading in the list (Table, Guide). */
export interface McSettingsHeading {
  readonly kind: "heading";
  readonly text: string;
}

/** A choice: a strip of cells, with an optional `caption` above it and, in the strip itself, a `heading` and `detail`. */
export interface McSettingsChoice {
  readonly kind: "choice";
  /** A small capitals line above the strip, outside it (the card size). */
  readonly caption?: string;
  /** The strip's own title and the line under it (the pad's labels). */
  readonly heading?: string;
  readonly detail?: string;
  /** Faded but still adjustable (a row whose feature is off). */
  readonly dimmed?: boolean;
  /** cell (default) | tile. */
  readonly look?: "cell" | "tile";
  readonly options: readonly McSegmentOption[];
}

/** A switch: a title over a line of detail, and a switch that says its state in words. */
export interface McSettingsSwitch {
  readonly kind: "switch";
  readonly stop: string;
  readonly title: string;
  readonly detail: string;
  readonly state: string;
  readonly on: boolean;
  readonly unavailable: boolean;
  /** What a tap raises (`mc-pressed`). */
  readonly action: unknown;
}

/** A row the owner draws itself (a slider, a button): its element goes in the slot of this name. */
export interface McSettingsSlot {
  readonly kind: "slot";
  readonly name: string;
}

/**
 * Any row, with a required stable, unique, non-localized `id` from its owner (a settings key, never a stop, a label or a
 * position): it keys the row, so its element (and a press in flight) follows it through a reorder or a change to its own
 * options. A duplicate id is reported and the later row left out.
 */
export type McSettingsRow = (McSettingsHeading | McSettingsChoice | McSettingsSwitch | McSettingsSlot) & {
  readonly id: string;
};

export interface McSettingsListProps {
  rows: readonly McSettingsRow[];
}
