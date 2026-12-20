/**
 * Listing a room in Live now on a server that asks for an account to do it (the `list-pass` capability, #1598). Turning
 * the switch on first gets a pass made for `LISTING_SERVER_ID` from the official service and sends it on the same
 * `lobby-set`; a device with no account session sends nothing and tells the host how to get one. Turning it off, and a room
 * without the capability (self-hosted, LAN, an older Worker), send the plain change as ever.
 */
import { LISTING_SERVER_ID } from "@mc/sync-worker/server-pass-protocol";
import { t } from "../../i18n/translate.js";
import { syncServiceUrl } from "../../save-data/transfer-config.js";
import { accountsOffered } from "../../sync/account/accounts-offered.js";
import { fetchServerPass, serverPassVia } from "../../sync/server-pass.js";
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

/** The host's switch: ON in a `list-pass` room goes through the account's pass, anything else is the plain change. */
export function setListed(ctx: Pick<ModelCtx, "st" | "api" | "ops">, on: boolean): void {
  if (on && ctx.st.room.listPass && !ctx.st.preview) ctx.ops.listRoom();
  else ctx.api.setLobby({ settings: { listed: on } });
}

/** The host has no account (or the room refused for want of one): the line, with the way to Account where this build has one. */
export function listNeedsAccount(flow: ListingFlow, accounts: boolean): void {
  if (accounts) flow.askAccount();
  else flow.say(t("room.listed.needsAccount"));
  flow.redraw();
}

/** Gets the account's pass for the listing and turns the room's listing on with it. Never rejects. */
export async function listRoomOn(flow: ListingFlow, deps: ListingDeps = listingDeps()): Promise<void> {
  const { st } = flow;
  if (st.listing) return;
  if (serverPassVia(deps.storage) !== "account") return listNeedsAccount(flow, deps.accounts);
  st.listing = true;
  try {
    const got = await fetchServerPass(LISTING_SERVER_ID, deps);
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
