import type { LiveServer } from "../../../view/online-model.js";
import type { OnlineEventDetail } from "../shared/online-events.types.js";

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
  /** What the button says instead, for a row that is no room: a self-hosted server on this network (#1454). */
  readonly action?: OnlineEventDetail | undefined;
  /**
   * A public room's menu (#1598): Hide this room, Hide this host's rooms (a listing with an account id), Report; or, for
   * a room shown with "Show hidden", Show again. Each item says its `action` (a `live-menu` event). Absent: no menu.
   */
  readonly menu?: readonly OnlineLiveMenuItem[] | undefined;
  /** The row'"'"'s menu is open (the store owns this; the element keeps no menu state). */
  readonly open?: boolean | undefined;
  /** The room is hidden and shown only because "Show hidden" is on: drawn dimmed. */
  readonly hidden?: boolean | undefined;
}

/** One item of a Live now row's menu (#1598). `key` is its focus stop: `<row key>:menu:<id>`. */
export interface OnlineLiveMenuItem {
  readonly id: "hide-room" | "hide-host" | "show-room" | "show-host" | "report";
  readonly key: string;
  readonly label: string;
  readonly action: OnlineEventDetail;
}

/** One filter chip (#1598). `key` is its focus stop (`live-filter:<group>:<value>`); a press says `action`. */
export interface OnlineLiveChipModel {
  readonly key: string;
  readonly label: string;
  readonly selected: boolean;
  readonly action: OnlineEventDetail;
}

/** A labelled group of chips where one is picked ("Any", "Standard", "Expert", …), or a group of on/off chips. */
export interface OnlineLiveChipGroup {
  readonly id: "difficulty" | "kind" | "lang" | "toggles";
  /** The group's label ("Difficulty"); null for the on/off chips. */
  readonly label: string | null;
  readonly chips: readonly OnlineLiveChipModel[];
}

/** Live now's search box and filters (#1598). */
export interface OnlineLiveFiltersModel {
  /** The search box: its text, placeholder, and focus stop `live-search`; typing says `{ type: "live-query", text }`. */
  readonly query: string;
  readonly placeholder: string;
  /** The "Filters" button (stop `live-filters`): opens and closes the chip groups; its label counts active filters. */
  readonly toggle: { readonly label: string; readonly open: boolean; readonly action: OnlineEventDetail };
  /** The chip groups, shown while `toggle.open`. */
  readonly groups: readonly OnlineLiveChipGroup[];
  /** "Clear filters" (stop `live-clear`), when any filter narrows the list; null otherwise. */
  readonly clear: { readonly label: string; readonly action: OnlineEventDetail } | null;
  /** A line over the rows when filters hide rooms: "2 rooms hidden by filters". Null when none are. */
  readonly note: string | null;
}

/** What the "Live now" panel shows. */
export interface OnlineLiveModel {
  readonly heading: string;
  readonly rows: readonly OnlineLiveRowModel[];
  /** The two lines said when there are no rooms. */
  readonly emptyTitle: string;
  readonly emptyBody: string;
  /** With nothing listed because the player hid every room: the chip that shows them again (stop `live-empty-show`). */
  readonly emptyAction?: { readonly label: string; readonly action: OnlineEventDetail } | null | undefined;
  /** "Ping to the server 35 ms · Good" (#1419), each server's when both are listed, or null while no socket is up. */
  readonly ping: string | null;
  /** The switch that lists the official server's rooms too, on a self-hosted server; null when there is nothing to mix. */
  readonly both: { readonly label: string; readonly on: boolean; readonly disabled: boolean } | null;
  /** The accessible name of a row's "⋯" menu button ("More"); "More" when absent. */
  readonly moreLabel?: string | undefined;
  /** The search and filters over the public rooms (#1598); absent for the LAN list. */
  readonly filters?: OnlineLiveFiltersModel | null | undefined;
  /** The LAN list where the player has not let the app use their network: this line and a chip replace the rows. */
  readonly look?: { readonly body: string; readonly label: string; readonly disabled: boolean } | null | undefined;
}
