import type { ControlGlyph } from "@mc/ui";

/** The one event the name prompt raises (composed, bubbling); it is in `GUARDED_EVENTS`. */
export const ONLINE_NAME_EVENT = "mc-online-name";

export type OnlineNameEventDetail =
  /** The field's text as typed. The scene keeps what it accepts; the field is put back to it otherwise. */
  | { readonly type: "input"; readonly text: string }
  /** Continue (the button, or Enter in the field). */
  | { readonly type: "continue" }
  /** Cancel, or a tap on the scrim. */
  | { readonly type: "cancel" };

export function onlineNameEvent(detail: OnlineNameEventDetail): CustomEvent<OnlineNameEventDetail> {
  return new CustomEvent<OnlineNameEventDetail>(ONLINE_NAME_EVENT, { detail, bubbles: true, composed: true });
}

/** Everything the prompt shows, already translated. */
export interface OnlineNameDialogModel {
  readonly title: string;
  readonly body: string;
  readonly placeholder: string;
  /** The name as the scene accepted it. */
  readonly value: string;
  readonly maxLength: number;
  /**
   * A password, not a name (a locked room's, #1454): the field hides what is typed and the browser is told not to keep it.
   * Absent: a name.
   */
  readonly secret?: boolean;
  /** "Type a name to continue.", or null. */
  readonly problem: string | null;
  readonly cancelLabel: string;
  readonly continueLabel: string;
  /** The Cancel key or button glyph while a keyboard or pad is in use. */
  readonly cancelGlyph: ControlGlyph | null;
}

declare global {
  interface HTMLElementEventMap {
    "mc-online-name": CustomEvent<OnlineNameEventDetail>;
  }
}

declare global {
  interface FeatureEvents {
    [ONLINE_NAME_EVENT]: OnlineNameEventDetail;
  }
}
