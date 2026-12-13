import type { ControlGlyph, PopupButton } from "@mc/ui";

/** The one event the seat-move sheet raises (composed, bubbling); it is in `GUARDED_EVENTS`. */
export const SEAT_MOVE_EVENT = "mc-seat-move";

export type SeatMoveEventDetail =
  /** A button of the sheet: `copy`, `again`, `close`, `claim` or `watch`. */
  | { readonly type: "press"; readonly key: string }
  /** A tap on the scrim, or a swipe down from the grab handle. */
  | { readonly type: "dismiss" };

export function seatMoveEvent(detail: SeatMoveEventDetail): CustomEvent<SeatMoveEventDetail> {
  return new CustomEvent<SeatMoveEventDetail>(SEAT_MOVE_EVENT, { detail, bubbles: true, composed: true });
}

/** The claim code this device shows. */
export interface SeatMoveCodeView {
  /** `ROOM-CLAIM`, or the claim code alone while the room's own code is not known. */
  readonly text: string;
  /** The QR modules ("1" dark, "0" light, one string a row), null when there is no room to name. */
  readonly qr: readonly string[] | null;
  /** What the QR code is, as assistive text. */
  readonly qrLabel: string;
  /** When the code runs out, as `Date.now()` milliseconds; null for one that does not (no countdown, a LAN room's). */
  readonly until: number | null;
  /** "Works once, for 4:12 more." for the time given as `m:ss`. */
  readonly left: (time: string) => string;
  /** "This code has run out." */
  readonly expired: string;
}

/** What the sheet shows, already translated. */
export interface SeatMoveDialogModel {
  readonly title: string;
  /** A bold first line (the notice's heading). */
  readonly headline: string | null;
  readonly lines: readonly string[];
  readonly code: SeatMoveCodeView | null;
  /** "Getting a code...", or why there is none. */
  readonly status: { readonly text: string; readonly problem: boolean } | null;
  /** "Anyone with this code can take your seat." under the code. */
  readonly privateNote: string | null;
  /** The note for a device on a sync identity. */
  readonly syncedNote: string | null;
  readonly buttons: readonly PopupButton[];
  /** The key or pad glyph of each button, by key. */
  readonly glyphs: Readonly<Record<string, ControlGlyph>>;
}

declare global {
  interface HTMLElementEventMap {
    "mc-seat-move": CustomEvent<SeatMoveEventDetail>;
  }
}

declare global {
  interface FeatureEvents {
    [SEAT_MOVE_EVENT]: SeatMoveEventDetail;
  }
}
