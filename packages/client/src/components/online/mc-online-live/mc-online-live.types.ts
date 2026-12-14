import type { LiveServer } from "../../../view/online-model.js";

/** One room in the "Live now" list. */
export interface OnlineLiveRowModel {
  /** The focus stop and the row's identity: `live:<code>:<action>`, with the server when both are listed. */
  readonly key: string;
  /** The square badge: a host's initial, or "H" / "J" for a room this device used. */
  readonly badge: string;
  readonly title: string;
  readonly detail: string;
  /** The room has a password (#1454): the label of its lock mark ("Password"). Absent: it has none. */
  readonly lock?: string | undefined;
  /** "Rejoin", "Join" or "Watch". */
  readonly actionLabel: string;
  /** The room code or id the button opens. */
  readonly target: string;
  /** Which server the room is on and its badge ("Official", "Self-hosted"), when both are listed. */
  readonly server?: { readonly id: LiveServer; readonly label: string } | undefined;
  /** A room is opening: the button does nothing. */
  readonly disabled: boolean;
  /** A LAN row (#956): the room server it is on. Its button says `{ type: "lan", target, url }` instead of `live`. */
  readonly url?: string | undefined;
}

/** What the "Live now" panel shows. */
export interface OnlineLiveModel {
  readonly heading: string;
  readonly rows: readonly OnlineLiveRowModel[];
  /** The two lines said when there are no rooms. */
  readonly emptyTitle: string;
  readonly emptyBody: string;
  /** "Ping to the server 35 ms · Good" (#1419), each server's when both are listed, or null while no socket is up. */
  readonly ping: string | null;
  /** The switch that lists the official server's rooms too, on a self-hosted server; null when there is nothing to mix. */
  readonly both: { readonly label: string; readonly on: boolean; readonly disabled: boolean } | null;
  /** The LAN list where the player has not let the app use their network: this line and a chip replace the rows. */
  readonly look?: { readonly body: string; readonly label: string; readonly disabled: boolean } | null | undefined;
}
