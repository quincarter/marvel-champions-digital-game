/**
 * Listing a room in Live now on a server that asks for an account to do it (the `list-pass` capability, #1598). Turning
 * the switch on first gets a listing pass from the official service (its account-only `list-pass` route) and sends it
 * on the same `lobby-set`, and only for a room on the official service: a self-hosted server never sees a pass, whatever
 * it advertises. A device with no account session sends nothing and tells the host how to get one. Turning it off, and a room
 * without the capability (self-hosted, LAN, an older Worker), send the plain change as ever.
 */
import { t } from "../../i18n/translate.js";
import { syncServiceUrl } from "../../save-data/transfer-config.js";
import { accountsOffered } from "../../sync/account/accounts-offered.js";
import { fetchListPass, serverPassVia } from "../../sync/server-pass.js";
import type { CodeStorage } from "../../sync/sync-credentials.js";
import type { ModelCtx } from "./lobby-buttons.js";
import type { LobbyHost } from "./lobby-state.js";

export interface ListingDeps {
  readonly storage: CodeStorage;
  readonly service: string | null;
  readonly fetch: (url: string, init: RequestInit) => Promise<Response>;
  /** Whether this build can open an Account page at all. */
  readonly accounts: boolean;
}

export function listingDeps(): ListingDeps {
  return {
    storage: localStorage,
    service: syncServiceUrl(),
    fetch: (url, init) => fetch(url, init),
    accounts: accountsOffered(),
  };
}

/** What the flow needs of the lobby screen. */
export interface ListingFlow extends Pick<LobbyHost, "st" | "api" | "alive" | "say" | "redraw"> {
  /** Offers the way to the Account page. */
  askAccount(): void;
}

const trimmed = (url: string): string => url.replace(/\/+$/, "");

/** Whether a room's server is the official sync service (a self-hosted server, or no server named, is not). */
export function isOfficialRoomServer(server: string | null | undefined, service: string | null): boolean {
  return !!server && !!service && trimmed(server) === trimmed(service);
}

/** The host's switch: ON in an official `list-pass` room goes through the account's pass, anything else is the plain change. */
export function setListed(ctx: Pick<ModelCtx, "st" | "api" | "ops">, on: boolean, service = syncServiceUrl()): void {
  if (on && ctx.st.room.listPass && isOfficialRoomServer(ctx.st.room.server, service) && !ctx.st.preview)
    ctx.ops.listRoom();
  else ctx.api.setLobby({ settings: { listed: on } });
}

/** The host has no account (or the room refused for want of one): the line, with the way to Account where this build has one. */
export function listNeedsAccount(flow: ListingFlow, accounts: boolean): void {
  if (accounts) flow.askAccount();
  else flow.say(t("room.listed.needsAccountNoPage"));
  flow.redraw();
}

/** Gets the account's pass for the listing and turns the room's listing on with it. Never rejects. */
export async function listRoomOn(flow: ListingFlow, deps: ListingDeps = listingDeps()): Promise<void> {
  const { st } = flow;
  if (st.listing) return;
  // Never hand a listing pass to a server that is not the official one, even one that advertises `list-pass`.
  if (!isOfficialRoomServer(st.room.server, deps.service)) {
    flow.api.setLobby({ settings: { listed: true } });
    return;
  }
  if (serverPassVia(deps.storage) !== "account") return listNeedsAccount(flow, deps.accounts);
  st.listing = true;
  try {
    const got = await fetchListPass(deps);
    if (!flow.alive()) return;
    if (typeof got === "string") {
      if (got === "signed-out") listNeedsAccount(flow, deps.accounts);
      else {
        flow.say(t("room.listed.passFailed"));
        flow.redraw();
      }
      return;
    }
    flow.api.setLobby({ settings: { listed: true }, listPass: got.pass });
  } finally {
    st.listing = false;
  }
}
