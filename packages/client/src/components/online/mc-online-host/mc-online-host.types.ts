/** What the online host block is given. */
export interface McOnlineHostProps {
  readonly detail: string;
  /** "Host a room", or "Connecting..." while it opens. */
  readonly label: string;
  /** A room is opening: the button does nothing. */
  readonly disabled: boolean;
  /** "Host on this network" (#956): its one-line detail; empty with the label where this device can't host on a LAN. */
  readonly lanDetail: string;
  /** "Host on this network", or "Connecting..." while it opens; empty draws no LAN button. */
  readonly lanLabel: string;
}
