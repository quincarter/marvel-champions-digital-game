import type { ControlGlyph } from "@mc/ui";

/** The one event the rejoin sheet raises (composed, bubbling); it is in `GUARDED_EVENTS`. */
export const REJOIN_EVENT = "mc-rejoin";

export type RejoinEventDetail =
  /** Cancel, or a tap on the scrim. */
  { readonly type: "cancel" };

export function rejoinEvent(detail: RejoinEventDetail): CustomEvent<RejoinEventDetail> {
  return new CustomEvent<RejoinEventDetail>(REJOIN_EVENT, { detail, bubbles: true, composed: true });
}

/** What the sheet shows, already translated. */
export interface RejoinDialogModel {
  /** "Rejoining". */
  readonly title: string;
  /** "Rejoining room ABC123..." or "Resuming your game...". */
  readonly line: string;
  readonly cancelLabel: string;
  /** The Cancel key or button glyph while a keyboard or pad is in use. */
  readonly cancelGlyph: ControlGlyph | null;
}

declare global {
  interface HTMLElementEventMap {
    "mc-rejoin": CustomEvent<RejoinEventDetail>;
  }
}

declare global {
  interface FeatureEvents {
    [REJOIN_EVENT]: RejoinEventDetail;
  }
}
