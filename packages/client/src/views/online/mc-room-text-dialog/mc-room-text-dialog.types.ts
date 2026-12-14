import type { ControlGlyph } from "@mc/ui";

/** The one event the room text prompt raises (composed, bubbling); it is in `GUARDED_EVENTS`. */
export const ROOM_TEXT_EVENT = "mc-room-text";

export type RoomTextEventDetail =
  /** The field's text as typed. The scene keeps what it accepts; the field is put back to it otherwise. */
  | { readonly type: "input"; readonly text: string }
  /** Continue (the button, or Enter in the field). */
  | { readonly type: "continue" }
  /** Cancel, or a tap on the scrim. */
  | { readonly type: "cancel" };

export function roomTextEvent(detail: RoomTextEventDetail): CustomEvent<RoomTextEventDetail> {
  return new CustomEvent<RoomTextEventDetail>(ROOM_TEXT_EVENT, { detail, bubbles: true, composed: true });
}

/** Everything the prompt shows, already translated. */
export interface RoomTextDialogModel {
  readonly title: string;
  readonly body: string;
  readonly placeholder: string;
  /** The text as the scene accepted it. */
  readonly value: string;
  readonly maxLength: number;
  /**
   * A password, not a name (#1454): the field hides what is typed and the browser is told not to keep it. Absent: plain
   * text.
   */
  readonly secret?: boolean;
  /** "That password isn't right.", or null. */
  readonly problem: string | null;
  readonly cancelLabel: string;
  readonly continueLabel: string;
  /** The Cancel key or button glyph while a keyboard or pad is in use. */
  readonly cancelGlyph: ControlGlyph | null;
}

declare global {
  interface HTMLElementEventMap {
    "mc-room-text": CustomEvent<RoomTextEventDetail>;
  }
}

declare global {
  interface FeatureEvents {
    [ROOM_TEXT_EVENT]: RoomTextEventDetail;
  }
}
