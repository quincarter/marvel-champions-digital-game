/** One room in the "Live now" list. */
export interface OnlineLiveRowModel {
  /** The focus stop and the row's identity: `live:<code>:<action>`. */
  readonly key: string;
  /** The square badge: a host's initial, or "H" / "J" for a room this device used. */
  readonly badge: string;
  readonly title: string;
  readonly detail: string;
  /** "Rejoin", "Join" or "Watch". */
  readonly actionLabel: string;
  /** The room code or id the button opens. */
  readonly target: string;
  /** A room is opening: the button does nothing. */
  readonly disabled: boolean;
}

/** What the "Live now" panel shows. */
export interface OnlineLiveModel {
  readonly heading: string;
  readonly rows: readonly OnlineLiveRowModel[];
  /** The two lines said when there are no rooms. */
  readonly emptyTitle: string;
  readonly emptyBody: string;
  /** "Ping to the server 35 ms · Good" (#1419), or null while the list's socket is down. */
  readonly ping: string | null;
}
