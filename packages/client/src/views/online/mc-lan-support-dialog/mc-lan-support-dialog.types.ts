import type { ControlGlyph, PopupButton } from "@mc/ui";
import type { LanSupport } from "../../../view/lan-support-table.js";

/** The one event the LAN support dialog raises (composed, bubbling); it is in `GUARDED_EVENTS`. */
export const LAN_SUPPORT_EVENT = "mc-lan-support";

export type LanSupportEventDetail =
  /** A button of the dialog: `guide` or `close`. */
  | { readonly type: "press"; readonly key: string }
  /** A tap on the scrim, or a swipe down from the grab handle. */
  | { readonly type: "dismiss" };

export function lanSupportEvent(detail: LanSupportEventDetail): CustomEvent<LanSupportEventDetail> {
  return new CustomEvent<LanSupportEventDetail>(LAN_SUPPORT_EVENT, { detail, bubbles: true, composed: true });
}

/** One cell: the word is always shown, so the answer is never colour alone. */
export interface LanSupportCell {
  readonly value: LanSupport;
  readonly text: string;
}

export interface LanSupportDialogRow {
  readonly label: string;
  /** Host, Finds games, Joins by link. */
  readonly cells: readonly [LanSupportCell, LanSupportCell, LanSupportCell];
}

/** What the dialog shows, already translated. */
export interface LanSupportDialogModel {
  readonly title: string;
  readonly intro: string;
  /** The table's accessible name. */
  readonly caption: string;
  /** The four column heads: where, host, finds, joins. */
  readonly columns: readonly [string, string, string, string];
  readonly rows: readonly LanSupportDialogRow[];
  readonly notes: readonly string[];
  readonly buttons: readonly PopupButton[];
  /** The key or pad glyph of each button, by key. */
  readonly glyphs: Readonly<Record<string, ControlGlyph>>;
}

declare global {
  interface HTMLElementEventMap {
    "mc-lan-support": CustomEvent<LanSupportEventDetail>;
  }
}

declare global {
  interface FeatureEvents {
    [LAN_SUPPORT_EVENT]: LanSupportEventDetail;
  }
}
