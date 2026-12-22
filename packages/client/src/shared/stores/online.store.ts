/**
 * Play online's screen state as a store: what the player typed, what is opening, the line under the buttons and the public
 * rooms last fetched, with one revision signal so the routed page draws again when any of it changed. The room itself is not
 * here: its state comes from the network (`platform/room.ts#onRoomState`) and the flow (`scenes/online/online-flow.ts`)
 * reacts to it, then calls `changed()`.
 */
import type { OnlineBusy } from "../../scenes/online/online-page-model.js";
import type { HomeServer, LanRoom } from "../../platform/lan.js";
import type { LiveListEntry, LivePing } from "../../view/online-model.js";
import { state } from "./signals.js";
import { DEFAULT_LIVE_FILTERS, type LiveFilters } from "../../view/live-filters.js";
import { NOTHING_HIDDEN, type LiveHidden } from "../../platform/live-hidden.js";
import { DEFAULT_QUICK_PICKS, type QuickPicks } from "../../scenes/online/quick-match.js";

export class OnlineStore {
  /** The code field's accepted text (tidied): what Join reads and what the field is put back to. */
  code = "";
  /** The server the link in `code` named (`JoinLink.server`), until the player edits the field; null: none did. */
  codeServer: string | null = null;
  /** What is opening: a hosted room, a joined one, or nothing. */
  busy: OnlineBusy = null;
  /** The code or id the current join asked for, so a room that is gone can be forgotten. */
  joining: string | null = null;
  /** The server that room is on, when the join named one (a Live now row); undefined: the one in use. */
  joiningServer: string | null | undefined = undefined;
  /** A line under the buttons: why the last try did not open a room. */
  message: string | null = null;
  /** The room whose code or link was not found on this server: "Try another server" joins it there (#1456). */
  elsewhere: string | null = null;
  /** The public "Live now" rooms last fetched (empty when offline or the fetch failed). */
  live: LiveListEntry[] = [];
  /** Each listed server's ping on its Live now socket (#1419); a server whose socket is down has none. */
  pings: LivePing[] = [];
  /** The rooms found on this network (#956). */
  lan: LanRoom[] = [];
  /** The self-hosted room servers found on this network (#1454). */
  homeServers: HomeServer[] = [];
  /** The player has not let the app use their network: the LAN list offers to look instead. */
  lanAsk = false;
  /** The self-hosted server in use wants its password before it lists its rooms. */
  locked = false;
  /** Live now's search and filters (#1598), for this visit of the page. */
  liveFilters: LiveFilters = DEFAULT_LIVE_FILTERS;
  /** The filter chips are open. */
  liveFiltersOpen = false;
  /** The rooms and hosts the player hid (#1598), read again when they change or sync brings a change. */
  liveHidden: LiveHidden = NOTHING_HIDDEN;
  /** The key of the Live now row whose "⋯" menu is open (one at a time), or null. The one owner: the page only draws it. */
  liveMenu: string | null = null;
  /** The Quick match panel is open (#1599). */
  quickOpen = false;
  /** Quick match's picks: scenario, difficulty and mode (null is any); the last ones are remembered (`platform/quick-match-picks.ts`). */
  quick: QuickPicks = DEFAULT_QUICK_PICKS;
  /** The text in Quick match's scenario search. */
  quickQuery = "";
  readonly #revision = state(0);

  /** Read inside a page's render: tracked, so the page draws again after `changed()`. */
  get revision(): number {
    return this.#revision.get();
  }

  changed(): void {
    this.#revision.set(this.#revision.get() + 1);
  }
}
