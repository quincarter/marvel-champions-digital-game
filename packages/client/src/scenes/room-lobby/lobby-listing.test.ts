// @vitest-environment happy-dom
import { listPassPath } from "@mc/sync-worker/server-pass-protocol";
import { describe, expect, it, vi } from "vitest";
import { ACCOUNT_SESSION_STORAGE_KEY } from "../../sync/account/account-session.js";
import { newRecoveryCode, SYNC_CODE_STORAGE_KEY } from "../../sync/sync-credentials.js";
import { refusalWords } from "../../view/room-lobby-model.js";
import { roomLobbyFixture } from "../../view/room-lobby-fixture.js";
import type { ModelCtx } from "./lobby-buttons.js";
import { headerModel } from "./lobby-chrome-model.js";
import { listRoomOn, setListed, type ListingDeps, type ListingFlow } from "./lobby-listing.js";
import { settingsModel } from "./lobby-settings-model.js";

vi.mock("../../save-data/transfer-config.js", async (original) => ({
  ...(await original<typeof import("../../save-data/transfer-config.js")>()),
  syncServiceUrl: () => "https://rooms.example.com",
}));
vi.mock("../../platform/room-server.js", () => ({ roomServiceUrl: () => "https://rooms.example.com" }));
vi.mock("../../ui/campaign-chrome.js", () => ({ villainPicture: () => null }));
vi.mock("../../session.js", () => ({ appSession: () => ({ settings: { reducedMotion: false } }) }));

const ACCOUNT = "a1".repeat(16);
const SESSION = {
  token: `mca.${ACCOUNT}.${"b2".repeat(8)}.${"S".repeat(43)}`,
  accountId: ACCOUNT,
  spaceId: "c3".repeat(16),
  dataKey: btoa("k".repeat(32)),
};

const storageWith = (kept: Record<string, string>) => ({
  getItem: (key: string) => kept[key] ?? null,
  setItem: () => undefined,
  removeItem: () => undefined,
});
const accountStorage = () => storageWith({ [ACCOUNT_SESSION_STORAGE_KEY]: JSON.stringify(SESSION) });

function flow(listPass = true, server = "https://sync.example") {
  const base = roomLobbyFixture("host");
  const room = { ...base, server, listPass, liveListOff: false };
  const setLobby = vi.fn();
  const say = vi.fn();
  const askAccount = vi.fn();
  const redraw = vi.fn();
  const st = { room, preview: false, listing: false, linkCopied: false, isHost: () => true };
  const f = { st, api: { setLobby }, say, askAccount, redraw, alive: () => true } as unknown as ListingFlow;
  return { f, st, setLobby, say, askAccount };
}

const okResponse = (pass: string) => new Response(JSON.stringify({ pass }), { status: 200 });

describe("listing a room that asks for an account (#1598)", () => {
  const withAccount = (fetchPass: ListingDeps["fetch"], accounts = true): ListingDeps => ({
    storage: accountStorage(),
    service: "https://sync.example",
    fetch: fetchPass,
    accounts,
  });

  it("fetches a pass from the account-only list-pass route and sends it with the same lobby-set that turns listing on", async () => {
    const { f, setLobby } = flow();
    const fetch = vi.fn(async () => okResponse("the.pass"));
    await listRoomOn(f, withAccount(fetch));
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`https://sync.example${listPassPath(SESSION.spaceId)}`);
    expect(JSON.parse(init.body as string)).toEqual({});
    expect(setLobby).toHaveBeenCalledExactlyOnceWith({ settings: { listed: true }, listPass: "the.pass" });
  });

  it("never fetches or sends a pass for a room on a self-hosted server, even one that advertises list-pass", async () => {
    const { f, setLobby } = flow(true, "https://my-rooms.example");
    const fetch = vi.fn(async () => okResponse("the.pass"));
    await listRoomOn(f, withAccount(fetch));
    expect(fetch).not.toHaveBeenCalled();
    expect(setLobby).toHaveBeenCalledExactlyOnceWith({ settings: { listed: true } });
  });

  it("sends nothing and offers the Account page when the device has no account session", async () => {
    const { f, setLobby, askAccount } = flow();
    const fetch = vi.fn();
    await listRoomOn(f, { storage: storageWith({}), service: "https://sync.example", fetch, accounts: true });
    expect(fetch).not.toHaveBeenCalled();
    expect(setLobby).not.toHaveBeenCalled();
    expect(askAccount).toHaveBeenCalledOnce();
  });

  it("does not count a recovery code as an account", async () => {
    const { f, setLobby, askAccount } = flow();
    const storage = storageWith({ [SYNC_CODE_STORAGE_KEY]: newRecoveryCode() });
    const fetch = vi.fn();
    await listRoomOn(f, { storage, service: "https://sync.example", fetch, accounts: true });
    expect(fetch).not.toHaveBeenCalled();
    expect(setLobby).not.toHaveBeenCalled();
    expect(askAccount).toHaveBeenCalledOnce();
  });

  it("says so in a line when this build has no Account page", async () => {
    const { f, say, askAccount } = flow();
    await listRoomOn(f, { storage: storageWith({}), service: "https://sync.example", fetch: vi.fn(), accounts: false });
    expect(askAccount).not.toHaveBeenCalled();
    expect(say).toHaveBeenCalledWith(expect.stringMatching(/no accounts/));
  });

  it("says it could not check the account, and sends nothing, when the pass fetch fails", async () => {
    const { f, setLobby, say, askAccount } = flow();
    await listRoomOn(
      f,
      withAccount(async () => {
        throw new Error("offline");
      }),
    );
    expect(setLobby).not.toHaveBeenCalled();
    expect(askAccount).not.toHaveBeenCalled();
    expect(say).toHaveBeenCalledWith(expect.stringMatching(/Could not check your account/));
  });

  it("asks for the account again when the service no longer knows the session", async () => {
    const { f, setLobby, askAccount } = flow();
    await listRoomOn(
      f,
      withAccount(async () => new Response("", { status: 401 })),
    );
    expect(setLobby).not.toHaveBeenCalled();
    expect(askAccount).toHaveBeenCalledOnce();
  });

  it("ignores a second press while the pass is on its way", async () => {
    const { f, setLobby } = flow();
    let release: (r: Response) => void = () => undefined;
    const fetch = vi.fn(() => new Promise<Response>((resolve) => (release = resolve)));
    const deps = withAccount(fetch);
    const first = listRoomOn(f, deps);
    await listRoomOn(f, deps);
    release(okResponse("p"));
    await first;
    expect(fetch).toHaveBeenCalledOnce();
    expect(setLobby).toHaveBeenCalledOnce();
  });
});

describe("the host's Live now switch", () => {
  function modelCtx(listPass: boolean, listed = false) {
    const base = roomLobbyFixture("host");
    const room = {
      ...base,
      server: "https://rooms.example.com",
      listPass,
      liveListOff: false,
      settings: base.settings && { ...base.settings, listed },
    };
    const setLobby = vi.fn();
    const listRoom = vi.fn();
    const actions = new Map<string, () => void>();
    const st = { room, preview: false, linkCopied: false, isHost: () => true };
    return {
      ctx: {
        st,
        ops: { listRoom },
        actions,
        installed: [],
        api: { setLobby },
        phone: false,
        gutter: 0,
      } as unknown as ModelCtx,
      setLobby,
      listRoom,
      actions,
    };
  }

  it("in a list-pass room, turning it on from the header or the settings goes through the pass flow, not a bare lobby-set", () => {
    const { ctx, setLobby, listRoom, actions } = modelCtx(true);
    headerModel(ctx, null, true, false);
    actions.get("listed")!();
    settingsModel(ctx, true, false);
    actions.get("listed")!();
    expect(listRoom).toHaveBeenCalledTimes(2);
    expect(setLobby).not.toHaveBeenCalled();
  });

  it("in a list-pass room, turning it off needs nothing", () => {
    const { ctx, setLobby, listRoom, actions } = modelCtx(true, true);
    headerModel(ctx, null, true, false);
    actions.get("listed")!();
    expect(setLobby).toHaveBeenCalledWith({ settings: { listed: false } });
    expect(listRoom).not.toHaveBeenCalled();
  });

  it("in a self-hosted list-pass room, it sends the plain change and never asks for a pass", () => {
    const { ctx, setLobby, listRoom } = modelCtx(true);
    (ctx.st.room as { server: string }).server = "https://my-rooms.example";
    setListed(ctx, true);
    expect(setLobby).toHaveBeenCalledWith({ settings: { listed: true } });
    expect(listRoom).not.toHaveBeenCalled();
  });

  it("in a room without list-pass, it sends the plain change and never asks for a pass", () => {
    const { ctx, setLobby, listRoom } = modelCtx(false);
    setListed(ctx, true);
    expect(setLobby).toHaveBeenCalledWith({ settings: { listed: true } });
    expect(listRoom).not.toHaveBeenCalled();
  });

  it("words a list-needs-account refusal as the account line", () => {
    const { ctx } = modelCtx(true);
    const words = refusalWords({ reason: "list-needs-account", seq: 1 } as never, ctx.st.room, true);
    expect(words).toMatchObject({ key: "room.listed.needsAccount" });
  });

  it("words it without the Account page in a build without accounts", () => {
    const { ctx } = modelCtx(true);
    const words = refusalWords({ reason: "list-needs-account", seq: 1 } as never, ctx.st.room, false);
    expect(words).toMatchObject({ key: "room.listed.needsAccountNoPage" });
  });
});
