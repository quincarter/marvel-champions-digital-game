/** What the online host block is given. */
export interface McOnlineHostProps {
  readonly detail: string;
  /** "Host a room", or "Connecting..." while it opens. */
  readonly label: string;
  /** A room is opening: the button does nothing. */
  readonly disabled: boolean;
}
