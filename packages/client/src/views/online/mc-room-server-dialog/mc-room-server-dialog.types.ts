import type { ControlGlyph } from "@mc/ui";

/** The one event the room server dialog raises (composed, bubbling); it is in `GUARDED_EVENTS`. */
export const ROOM_SERVER_EVENT = "mc-room-server";

export type RoomServerEventDetail =
  /** Official or Custom picked. */
  | { readonly type: "choose"; readonly mode: "official" | "custom" }
  /** The address field's text as typed. The scene keeps it and puts the field back to it otherwise. */
  | { readonly type: "input"; readonly text: string }
  /** The password field's text as typed. */
  | { readonly type: "password"; readonly text: string }
  /** One of the need block's actions: open the account screen or the recovery code screen. */
  | { readonly type: "open"; readonly where: "account" | "code" }
  /** Check (the button, or Enter in the field). */
  | { readonly type: "check" }
  | { readonly type: "save" }
  /** Cancel, or a tap on the scrim. */
  | { readonly type: "cancel" };

export function roomServerEvent(detail: RoomServerEventDetail): CustomEvent<RoomServerEventDetail> {
  return new CustomEvent<RoomServerEventDetail>(ROOM_SERVER_EVENT, { detail, bubbles: true, composed: true });
}

/** One line under the field: what the check found, or why something can't be done. */
export interface RoomServerNote {
  readonly tone: "ok" | "warn" | "error" | "info";
  readonly text: string;
}

/** Everything the dialog shows, already translated. */
export interface RoomServerDialogModel {
  readonly title: string;
  readonly body: string;
  readonly mode: "official" | "custom";
  /** Leaves out the Official / Custom choice: a join link named the server. */
  readonly fixed?: boolean;
  /** Only the password is asked for: the address is words, not a field, and Check goes once the server answered. */
  readonly locked?: boolean;
  readonly officialLabel: string;
  readonly customLabel: string;
  readonly placeholder: string;
  readonly value: string;
  readonly maxLength: number;
  readonly checkLabel: string;
  /** Why Check can't be pressed now (nothing typed, or a check is running), or undefined. */
  readonly checkDisabled?: string;
  /** The password field, under the notes; absent when the server has none or already has it. */
  readonly password?: {
    readonly label: string;
    readonly value: string;
    readonly maxLength: number;
    readonly invalid: boolean;
    readonly disabled: boolean;
  };
  readonly notes: readonly RoomServerNote[];
  /** A server that asks for an account or a recovery code this device doesn't have; shown after the notes. */
  readonly need?: {
    readonly title: string;
    readonly text: string;
    readonly actions: readonly { readonly key: "account" | "code"; readonly label: string }[];
  };
  /** A small muted paragraph at the end of the body. */
  readonly privacy?: string;
  readonly cancelLabel: string;
  readonly saveLabel: string;
  /** Why Save can't be pressed yet (a custom address not checked), or undefined. */
  readonly saveDisabled?: string;
  /** The Cancel key or button glyph while a keyboard or pad is in use. */
  readonly cancelGlyph: ControlGlyph | null;
}

declare global {
  interface HTMLElementEventMap {
    "mc-room-server": CustomEvent<RoomServerEventDetail>;
  }
}

declare global {
  interface FeatureEvents {
    [ROOM_SERVER_EVENT]: RoomServerEventDetail;
  }
}
