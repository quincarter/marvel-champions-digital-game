/**
 * Everything Play online's elements say to the scene: one `mc-online` event (bubbles and composed) whose `detail` is one
 * of these, so the region guard (`GUARDED_EVENTS`) holds the lot back while the scene is not taking input. The code
 * field's own `mc-field-focus` passes through as it is (it is guarded already).
 */
export const ONLINE_EVENT = "mc-online";

export type OnlineEventDetail =
  /** Back to the Title (or, while a room is opening, cancel it). */
  | { readonly type: "back" }
  /** "Change name" / "Set a name". */
  | { readonly type: "name" }
  /** "Change server": which server the rooms are on. */
  | { readonly type: "server" }
  /** "Try another server", after a code that was not found. */
  | { readonly type: "elsewhere" }
  /** "Host a room". */
  | { readonly type: "host" }
  /** "Host on this network" (#956). */
  | { readonly type: "host-lan" }
  /** A "LAN games" row's button: that room, on the server at `url`. */
  | { readonly type: "lan"; readonly target: string; readonly url: string }
  /** "Look for LAN games", where the system asks the player first. */
  | { readonly type: "lan-look" }
  /** "LAN games: what works where": opens the page that says which platforms can host, find and join. */
  | { readonly type: "lan-support" }
  /** "Join" (the button, or Enter in the code field). */
  | { readonly type: "join" }
  /** The code field's text, as typed: the scene tidies it and puts the field back to what it accepted. */
  | { readonly type: "code"; readonly text: string }
  /** Live now's "Official rooms too": list both servers' rooms, or only the one in use. */
  | { readonly type: "both"; readonly on: boolean }
  /** A "Live now" row's button: Rejoin, Join or Watch that room; `server` says where it is when both are listed. */
  | { readonly type: "live"; readonly target: string; readonly server?: "official" | "custom" }
  /** "Continue here": takes the player's seat in room `target` (its plain 6-character code) over from their other device (#886). */
  | { readonly type: "continue"; readonly target: string };

export function onlineEvent(detail: OnlineEventDetail): CustomEvent<OnlineEventDetail> {
  return new CustomEvent<OnlineEventDetail>(ONLINE_EVENT, { detail, bubbles: true, composed: true });
}

declare global {
  interface HTMLElementEventMap {
    "mc-online": CustomEvent<OnlineEventDetail>;
  }
}

declare global {
  interface FeatureEvents {
    [ONLINE_EVENT]: OnlineEventDetail;
  }
}
