/** What the online name row is given. */
export interface McOnlineNameRowProps {
  /** "Playing as {name}", or "Your name" while none is set. */
  readonly label: string;
  /** "Change name", or "Set a name". */
  readonly changeLabel: string;
  /** A room is opening: the button does nothing. */
  readonly disabled: boolean;
}
