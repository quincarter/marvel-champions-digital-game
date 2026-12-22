/**
 * Everything Play online's elements say to the scene: one `mc-online` event (bubbles and composed) whose `detail` is one
 * of these, so the region guard (`GUARDED_EVENTS`) holds the lot back while the scene is not taking input. The code
 * field's own `mc-field-focus` passes through as it is (it is guarded already).
 */
import type { LiveFilters } from "../../../view/live-filters.js";

/** What one Live now filter chip changes (the search has its own event). */
export type LiveFilterPatch = Partial<Omit<LiveFilters, "query">>;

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
  /** "Quick match": opens or closes the panel that finds a seat in an open room (#1599). */
  | { readonly type: "quick-open" }
  /** The panel's scenario search, as typed. */
  | { readonly type: "quick-query"; readonly text: string }
  /** One pick: the scenario (an id, or null for any), the difficulty or the mode. */
  | { readonly type: "quick-pick"; readonly pick: "scenario" | "difficulty" | "kind"; readonly value: string | null }
  /** "Find a seat". */
  | { readonly type: "quick-go" }
  /** "Cancel" while a seat is being looked for. */
  | { readonly type: "quick-cancel" }
  /** "Host on this network" (#956). */
  | { readonly type: "host-lan" }
  /** A "LAN games" row's button: that room, on the server at `url`. */
  | { readonly type: "lan"; readonly target: string; readonly url: string }
  /** "Use" beside a self-hosted room server found on this network (#1454): asks for its password, then keeps it. */
  | { readonly type: "lan-server"; readonly url: string }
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
  /** Live now's search box (#1598): the text as typed. */
  | { readonly type: "live-query"; readonly text: string }
  /** A Live now filter chip (#1598): the filters it changes. */
  | { readonly type: "live-filter"; readonly patch: LiveFilterPatch }
  /** Live now's "Filters" button (#1598): opens or closes the filter chips. */
  | { readonly type: "live-filters-open" }
  /** Live now's "Clear filters" (#1598): back to the default filters, the search kept. */
  | { readonly type: "live-clear" }
  /**
   * A Live now row's menu (#1598): hide that room or every room of its host, show it again, or report it. `place` is the
   * room's place in the hidden list (`<server>:<code>`).
   */
  | {
      readonly type: "live-menu";
      readonly action: "hide-room" | "hide-host" | "show-room" | "show-host" | "report";
      readonly target: string;
      readonly place: string;
      readonly server?: "official" | "custom";
      readonly hostId?: string;
    }
  /** A Live now row's "⋯" button (#1598): opens or closes that row's menu (`row` is the row's key, `live:<code>:<action>`). */
  | { readonly type: "live-menu-toggle"; readonly row: string }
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
