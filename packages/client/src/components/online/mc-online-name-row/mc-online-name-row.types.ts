/** What the row's button changes; also its focus stop. */
export type OnlineRowKind = "name" | "server";

/** What the online name row is given. */
export interface McOnlineNameRowProps {
  /** The player's name, or the room server. */
  readonly kind: OnlineRowKind;
  /** "Playing as {name}", or "Your name" while none is set. */
  readonly label: string;
  /** "Change name", or "Set a name". */
  readonly changeLabel: string;
  /** A room is opening: the button does nothing. */
  readonly disabled: boolean;
}
