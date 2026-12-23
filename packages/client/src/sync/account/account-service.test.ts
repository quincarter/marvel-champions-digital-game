import { afterEach, describe, expect, it, vi } from "vitest";
import type { AccountSession } from "@mc/sync-worker/account-protocol";
import {
  AccountService,
  isClerkCallbackUrl,
  type AccountServiceDeps,
  type AccountSyncLink,
} from "./account-service.js";
import { ACCOUNT_SESSION_STORAGE_KEY, loadAccountSession, storedAccountCredentials } from "./account-session.js";
import type { ClerkPort } from "./clerk-port.js";
import type { AccountLinkResult } from "../sync-service.js";
import { SYNC_CODE_STORAGE_KEY } from "../sync-credentials.js";

const ACCOUNT_ID = "a".repeat(32);
const DEVICE_ID = "b".repeat(16);
const TOKEN = `mca.${ACCOUNT_ID}.${DEVICE_ID}.${"s".repeat(43)}`;
const DATA_KEY = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));
const SPACE_ID = "c".repeat(32);
const RECOVERY_CODE = "ABCDEFGHJKMNPQRSTUVWXYZ23";

const wireDevice = (id: string) => ({
  id,
  name: `Device ${id}`,
  platform: "web" as const,
  createdAt: 1,
  lastSeen: 2,
});

const SESSION: AccountSession = {
  sessionToken: TOKEN,
  accountId: ACCOUNT_ID,
  spaceId: SPACE_ID,
  dataKey: DATA_KEY,
  devices: [wireDevice(DEVICE_ID), wireDevice("d".repeat(16))],
  currentDeviceId: DEVICE_ID,
};

function memoryStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    map,
  };
}

const jsonResponse = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status });

interface Harness {
  readonly service: AccountService;
  readonly storage: ReturnType<typeof memoryStorage>;
  readonly fetch: ReturnType<typeof vi.fn>;
  readonly loadClerk: ReturnType<typeof vi.fn>;
  readonly clerk: { port: ClerkPort; signOut: ReturnType<typeof vi.fn>; getToken: ReturnType<typeof vi.fn> };
  readonly sync: AccountSyncLink & {
    linkAccount: ReturnType<typeof vi.fn>;
    unlinkAccount: ReturnType<typeof vi.fn>;
    recovery: boolean;
  };
  readonly clearLocalData: ReturnType<typeof vi.fn>;
  readonly replaceUrl: ReturnType<typeof vi.fn>;
  readonly goTo: ReturnType<typeof vi.fn>;
  online: boolean;
  url: string;
}

function harness(
  options: {
    stored?: boolean;
    key?: string | undefined;
    recovery?: boolean;
    routes?: (url: string, init: RequestInit) => Response | undefined;
  } = {},
): Harness {
  const storage = memoryStorage({
    ...(options.stored
      ? {
          [ACCOUNT_SESSION_STORAGE_KEY]: JSON.stringify({
            token: TOKEN,
            accountId: ACCOUNT_ID,
            spaceId: SPACE_ID,
            dataKey: DATA_KEY,
          }),
        }
      : {}),
    // A recovery-code link is a stored code, which the sign-in asks about (`#complete` reads storage).
    ...(options.recovery ? { [SYNC_CODE_STORAGE_KEY]: RECOVERY_CODE } : {}),
  });
  const signOut = vi.fn(async () => undefined);
  const getToken = vi.fn(async () => "clerk-jwt");
  const port: ClerkPort = {
    session: { getToken },
    startOAuth: vi.fn(async () => "https://provider.test/sign-in"),
    finishRedirect: vi.fn(async () => undefined),
    emailStart: vi.fn(async () => undefined),
    emailVerify: vi.fn(async () => undefined),
    signOut,
  };
  const loadClerk = vi.fn(async () => port);
  const fetchFn = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input);
    const custom = options.routes?.(url, init);
    if (custom) return custom;
    const path = url.replace("https://sync.test", "");
    const method = init.method ?? "GET";
    if (path === "/auth/session" && method === "POST") return jsonResponse(201, SESSION);
    if (path === "/auth/session" && method === "DELETE") return jsonResponse(204);
    if (path === "/auth/devices" && method === "GET") {
      return jsonResponse(200, { devices: SESSION.devices, currentDeviceId: DEVICE_ID });
    }
    return jsonResponse(404, { reason: "not-found", error: "no" });
  });
  const sync = {
    recovery: options.recovery ?? false,
    hasRecoveryLink() {
      return this.recovery;
    },
    recoveryCode() {
      return this.recovery ? "ABCDEFGHJKMNPQRSTUVWXYZ23" : null;
    },
    // Nothing to ask about: `account-existing-saves.test.ts` has the devices that hold saves.
    accountJoinPreview: vi.fn(async () => ({ ok: true as const, question: null })),
    replaceWithAccount: vi.fn(async () => ({ ok: true as const })),
    linkAccount: vi.fn(async (): Promise<AccountLinkResult> => "linked"),
    unlinkAccount: vi.fn(async () => undefined),
  };
  const clearLocalData = vi.fn(async () => undefined);
  const replaceUrl = vi.fn();
  const goTo = vi.fn();
  const state = { online: true, url: "https://game.test/account" };
  const deps: AccountServiceDeps = {
    storage,
    sync,
    baseUrl: () => "https://sync.test",
    fetch: fetchFn as unknown as typeof fetch,
    publishableKey: "key" in options ? options.key : "pk_test",
    loadClerk,
    isOnline: () => state.online,
    device: () => ({ platform: "web", name: "Test browser" }),
    currentUrl: () => state.url,
    replaceUrl,
    goTo,
    clearLocalData,
  };
  const service = new AccountService(deps);
  return {
    service,
    storage,
    fetch: fetchFn,
    loadClerk,
    clerk: { port, signOut, getToken },
    sync,
    clearLocalData,
    replaceUrl,
    goTo,
    get online() {
      return state.online;
    },
    set online(value: boolean) {
      state.online = value;
    },
    get url() {
      return state.url;
    },
    set url(value: string) {
      state.url = value;
    },
  };
}

describe("account service", () => {
  it("drops the session Clerk makes for a sign-in cancelled while the code is checked", async () => {
    const h = harness();
    let checked = (): void => undefined;
    vi.mocked(h.clerk.port.emailVerify).mockImplementationOnce(
      () => new Promise<void>((resolve) => (checked = resolve)),
    );
    await h.service.emailStart("me@example.com");
    const verifying = h.service.emailVerify("123456");
    await vi.waitFor(() => expect(h.clerk.port.emailVerify).toHaveBeenCalled());
    h.service.cancelSignIn();
    const before = h.clerk.signOut.mock.calls.length;
    checked();
    await verifying;
    expect(h.clerk.signOut.mock.calls.length).toBe(before + 1);
    expect(h.fetch).not.toHaveBeenCalled();
  });

  it.each(["left", "cancelled"])("never goes to the provider when the press is %s before it answers", async (how) => {
    const h = harness();
    let answer = (_address: string): void => undefined;
    vi.mocked(h.clerk.port.startOAuth).mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
    const pressed = h.service.signInWith("google");
    await vi.waitFor(() => expect(h.clerk.port.startOAuth).toHaveBeenCalled());
    if (how === "left") h.service.leavePage();
    else h.service.cancelSignIn();
    expect(h.service.status()).toEqual({ kind: "signed-out" });
    answer("https://provider.test/sign-in");
    await pressed;
    expect(h.goTo).not.toHaveBeenCalled();
  });

  it("never takes the browser to the provider once the page is left while the SDK loads", async () => {
    const h = harness();
    let load = (): void => undefined;
    h.loadClerk.mockImplementationOnce(() => new Promise((resolve) => (load = () => resolve(h.clerk.port))));
    const pressed = h.service.signInWith("google");
    h.service.leavePage();
    expect(h.service.busy()).toBe(false);
    load();
    await pressed;
    expect(h.clerk.port.startOAuth).not.toHaveBeenCalled();
    expect(h.service.status()).toEqual({ kind: "signed-out" });
  });

  it("asks the Worker for nothing when the sign-in is cancelled before Clerk gives its token", async () => {
    const h = harness();
    let give = (_token: string): void => undefined;
    h.clerk.getToken.mockImplementationOnce(() => new Promise<string>((resolve) => (give = resolve)));
    await h.service.emailStart("me@example.com");
    const verifying = h.service.emailVerify("123456");
    await vi.waitFor(() => expect(h.clerk.getToken).toHaveBeenCalled());
    h.service.cancelSignIn();
    give("clerk-jwt");
    await verifying;
    expect(h.fetch).not.toHaveBeenCalled();
    expect(h.service.status().kind).toBe("signed-out");
  });

  it("imports nothing and fetches nothing until open(), even with a stored session", () => {
    const h = harness({ stored: true });
    expect(h.loadClerk).not.toHaveBeenCalled();
    expect(h.fetch).not.toHaveBeenCalled();
    expect(h.service.status().kind).toBe("signed-in");
  });

  it("is unavailable without a publishable key and never loads Clerk", async () => {
    const h = harness({ key: undefined });
    expect(h.service.status().kind).toBe("unavailable");
    await h.service.open();
    await h.service.signInWith("google");
    expect(h.service.status().kind).toBe("unavailable");
    expect(h.loadClerk).not.toHaveBeenCalled();
    expect(h.fetch).not.toHaveBeenCalled();
  });

  it("reads offline when there is no network, without loading Clerk or throwing", async () => {
    const h = harness();
    h.online = false;
    await h.service.open();
    expect(h.service.status().kind).toBe("offline");
    expect(h.loadClerk).not.toHaveBeenCalled();
  });

  it("reads offline when the SDK cannot be loaded at a sign-in press", async () => {
    const h = harness();
    h.loadClerk.mockRejectedValueOnce(new Error("Failed to fetch dynamically imported module"));
    await h.service.open();
    await h.service.signInWith("google");
    expect(h.service.status().kind).toBe("offline");
    await h.service.open();
    expect(h.service.status().kind).toBe("signed-out");
  });

  it("opens signed out with a key: no Clerk and no request until a sign-in is pressed, then Clerk loads once", async () => {
    const h = harness();
    await h.service.open();
    await h.service.open();
    expect(h.service.status().kind).toBe("signed-out");
    expect(h.loadClerk).not.toHaveBeenCalled();
    expect(h.fetch).not.toHaveBeenCalled();
    await h.service.signInWith("google");
    h.service.cancelSignIn();
    await h.service.signInWith("google");
    expect(h.loadClerk).toHaveBeenCalledTimes(1);
  });

  it("email sign-in stores the session, links sync and drops the Clerk session", async () => {
    const h = harness();
    await h.service.open();
    await h.service.emailStart(" me@example.com ");
    expect(h.service.status()).toEqual({ kind: "signing-in", method: "email", emailSentTo: "me@example.com" });
    await h.service.emailVerify("123456");
    const status = h.service.status();
    expect(status.kind).toBe("signed-in");
    if (status.kind !== "signed-in") return;
    expect(status.accountId).toBe(ACCOUNT_ID);
    expect(status.devices.map((d) => [d.id, d.current])).toEqual([
      [DEVICE_ID, true],
      ["d".repeat(16), false],
    ]);
    expect(loadAccountSession(h.storage)?.token).toBe(TOKEN);
    expect(h.sync.linkAccount).toHaveBeenCalledTimes(1);
    const creds = h.sync.linkAccount.mock.calls[0]![0] as { spaceId: string; token: string };
    expect(creds.spaceId).toBe(SPACE_ID);
    expect(creds.token).toBe(TOKEN);
    const post = h.fetch.mock.calls.find(([url]) => String(url).endsWith("/auth/session"))!;
    expect(JSON.parse((post[1] as RequestInit).body as string)).toEqual({
      clerkToken: "clerk-jwt",
      device: { platform: "web", name: "Test browser" },
    });
    expect(h.clerk.signOut).toHaveBeenCalled();
  });

  it("a stored session syncs on a later start without loading Clerk", async () => {
    const h = harness({ stored: true });
    const creds = await storedAccountCredentials(h.storage);
    expect(creds?.spaceId).toBe(SPACE_ID);
    expect(creds?.token).toBe(TOKEN);
    expect(h.loadClerk).not.toHaveBeenCalled();
    expect(h.fetch).not.toHaveBeenCalled();
  });

  it("open() with a stored session lists devices without loading Clerk", async () => {
    const h = harness({ stored: true });
    await h.service.open();
    expect(h.loadClerk).not.toHaveBeenCalled();
    const status = h.service.status();
    expect(status.kind === "signed-in" && status.devices.length).toBe(2);
  });

  it("a 401 clears the session quietly and keeps local saves", async () => {
    const h = harness({
      stored: true,
      routes: (url) =>
        url.endsWith("/auth/devices") ? jsonResponse(401, { reason: "unauthorized", error: "x" }) : undefined,
    });
    await h.service.open();
    expect(h.service.status().kind).toBe("signed-out");
    expect(h.storage.map.has(ACCOUNT_SESSION_STORAGE_KEY)).toBe(false);
    expect(h.sync.unlinkAccount).toHaveBeenCalledTimes(1);
    expect(h.clearLocalData).not.toHaveBeenCalled();
  });

  it("stays signed in with the last known state when offline", async () => {
    const h = harness({ stored: true });
    h.online = false;
    await h.service.open();
    expect(h.service.status().kind).toBe("signed-in");
    expect(h.fetch).not.toHaveBeenCalled();
  });

  it("sign-out keeps local saves when asked, and tells the Worker", async () => {
    const h = harness({ stored: true });
    await h.service.signOut(true);
    expect(h.service.status().kind).toBe("signed-out");
    expect(h.storage.map.has(ACCOUNT_SESSION_STORAGE_KEY)).toBe(false);
    expect(h.sync.unlinkAccount).toHaveBeenCalled();
    expect(h.clearLocalData).not.toHaveBeenCalled();
    expect(
      h.fetch.mock.calls.some(([url, init]) => String(url).endsWith("/auth/session") && init.method === "DELETE"),
    ).toBe(true);
  });

  it("sign-out signs out locally even when the Worker is unreachable, and clears saves when told to", async () => {
    const h = harness({ stored: true });
    h.fetch.mockRejectedValue(new TypeError("offline"));
    await h.service.signOut(false);
    expect(h.service.status().kind).toBe("signed-out");
    expect(h.clearLocalData).toHaveBeenCalledTimes(1);
  });

  describe("delete account", () => {
    const route = (answer: Response) => (url: string, init: RequestInit) =>
      url.endsWith("/auth/account") && init.method === "DELETE" ? answer : undefined;

    it("clears the session, unlinks sync, keeps local saves and says the account was deleted", async () => {
      const h = harness({ stored: true, routes: route(jsonResponse(200, { deleted: true })) });
      await h.service.deleteAccount();
      expect(h.service.status()).toEqual({ kind: "signed-out", deleted: true });
      expect(h.storage.map.has(ACCOUNT_SESSION_STORAGE_KEY)).toBe(false);
      expect(h.sync.unlinkAccount).toHaveBeenCalled();
      expect(h.clearLocalData).not.toHaveBeenCalled();
      const call = h.fetch.mock.calls.find(([url]) => String(url).endsWith("/auth/account"))!;
      expect(call[1].headers.Authorization).toBe(`Bearer ${TOKEN}`);
    });

    it("forgets the notice on the next visit", async () => {
      const h = harness({ stored: true, routes: route(jsonResponse(200, { deleted: true })) });
      await h.service.deleteAccount();
      await h.service.open();
      expect(h.service.status()).toEqual({ kind: "signed-out" });
    });

    it("keeps the session on a 502 and says the deletion started and needs finishing", async () => {
      const h = harness({ stored: true, routes: route(jsonResponse(502, { reason: "upstream", error: "upstream" })) });
      await h.service.deleteAccount();
      expect(h.service.status()).toMatchObject({ kind: "error", code: "delete-failed" });
      expect(h.storage.map.has(ACCOUNT_SESSION_STORAGE_KEY)).toBe(true);
      expect(h.sync.unlinkAccount).not.toHaveBeenCalled();
    });

    it("keeps the session on a 500 as well", async () => {
      const h = harness({ stored: true, routes: route(jsonResponse(500, { reason: "internal", error: "boom" })) });
      await h.service.deleteAccount();
      expect(h.service.status()).toMatchObject({ kind: "error", code: "delete-failed" });
      expect(h.storage.map.has(ACCOUNT_SESSION_STORAGE_KEY)).toBe(true);
    });

    it("says deleting is unavailable on a 503, with nothing touched", async () => {
      const h = harness({
        stored: true,
        routes: route(jsonResponse(503, { reason: "delete-unavailable", error: "no" })),
      });
      await h.service.deleteAccount();
      expect(h.service.status()).toMatchObject({ kind: "error", code: "delete-unavailable" });
      expect(h.storage.map.has(ACCOUNT_SESSION_STORAGE_KEY)).toBe(true);
    });

    it("lands on the deleting status on a 409, keeping the session", async () => {
      const h = harness({ stored: true, routes: route(jsonResponse(409, { reason: "deleting", error: "x" })) });
      await h.service.deleteAccount();
      expect(h.service.status()).toEqual({ kind: "deleting", accountId: ACCOUNT_ID });
      expect(h.storage.map.has(ACCOUNT_SESSION_STORAGE_KEY)).toBe(true);
      expect(h.sync.unlinkAccount).not.toHaveBeenCalled();
    });

    it("sets a signed-out status when there is no session to delete", async () => {
      const h = harness();
      await h.service.deleteAccount();
      expect(h.service.status()).toEqual({ kind: "signed-out" });
      expect(h.fetch).not.toHaveBeenCalled();
    });

    it("says offline without asking the Worker, and keeps the session", async () => {
      const h = harness({ stored: true });
      h.online = false;
      await h.service.deleteAccount();
      expect(h.service.status()).toMatchObject({ kind: "error", code: "delete-offline" });
      expect(h.fetch).not.toHaveBeenCalled();
      expect(h.storage.map.has(ACCOUNT_SESSION_STORAGE_KEY)).toBe(true);
    });

    it("signs out quietly on a 401", async () => {
      const h = harness({ stored: true, routes: route(jsonResponse(401, { reason: "unauthorized", error: "no" })) });
      await h.service.deleteAccount();
      expect(h.service.status()).toEqual({ kind: "signed-out" });
      expect(h.sync.unlinkAccount).toHaveBeenCalled();
    });
  });

  describe("a deletion that did not finish (409 deleting)", () => {
    const deleting = (url: string) =>
      url.includes("/auth/") && !url.endsWith("/auth/session")
        ? jsonResponse(409, { reason: "deleting", error: "x" })
        : undefined;

    it("keeps the session and shows the deleting status when the device list answers 409", async () => {
      const h = harness({ stored: true, routes: deleting });
      await h.service.open();
      expect(h.service.status()).toEqual({ kind: "deleting", accountId: ACCOUNT_ID });
      expect(h.storage.map.has(ACCOUNT_SESSION_STORAGE_KEY)).toBe(true);
      expect(h.sync.unlinkAccount).not.toHaveBeenCalled();
    });

    it("stays deleting across a reopen and finishes when deleteAccount succeeds", async () => {
      let finishing = false;
      const h = harness({
        stored: true,
        routes: (url, init) =>
          finishing && url.endsWith("/auth/account") && init.method === "DELETE"
            ? jsonResponse(200, { deleted: true })
            : deleting(url),
      });
      await h.service.open();
      await h.service.open();
      expect(h.service.status().kind).toBe("deleting");
      finishing = true;
      await h.service.deleteAccount();
      expect(h.service.status()).toEqual({ kind: "signed-out", deleted: true });
      expect(h.storage.map.has(ACCOUNT_SESSION_STORAGE_KEY)).toBe(false);
    });

    it("Finish deleting on an account that finished elsewhere says it was deleted", async () => {
      let gone = false;
      const h = harness({
        stored: true,
        routes: (url, init) =>
          gone && url.endsWith("/auth/account") && init.method === "DELETE"
            ? jsonResponse(401, { reason: "unauthorized", error: "x" })
            : deleting(url),
      });
      await h.service.open();
      expect(h.service.status().kind).toBe("deleting");
      gone = true;
      await h.service.deleteAccount();
      expect(h.service.status()).toEqual({ kind: "signed-out", deleted: true });
      expect(h.storage.map.has(ACCOUNT_SESSION_STORAGE_KEY)).toBe(false);
    });

    it("sign-in 410 says the account was deleted, and sign-in 409 asks to try later", async () => {
      const gone = harness({
        routes: (url, init) =>
          url.endsWith("/auth/session") && init.method === "POST"
            ? jsonResponse(410, { reason: "deleted", error: "gone" })
            : undefined,
      });
      await gone.service.open();
      await gone.service.emailStart("me@example.com");
      await gone.service.emailVerify("123456");
      expect(gone.service.status()).toEqual({ kind: "signed-out", deleted: true });
      expect(gone.storage.map.has(ACCOUNT_SESSION_STORAGE_KEY)).toBe(false);
      const wait = harness({
        routes: (url, init) =>
          url.endsWith("/auth/session") && init.method === "POST"
            ? jsonResponse(409, { reason: "deleting", error: "x" })
            : undefined,
      });
      await wait.service.open();
      await wait.service.emailStart("me@example.com");
      await wait.service.emailVerify("123456");
      expect(wait.service.status()).toMatchObject({ kind: "error", code: "sign-in-deleting" });
      expect(wait.storage.map.has(ACCOUNT_SESSION_STORAGE_KEY)).toBe(false);
    });
  });

  it("does not drop a recovery-code link without asking", async () => {
    const h = harness({ recovery: true });
    await h.service.open();
    await h.service.emailStart("me@example.com");
    await h.service.emailVerify("123456");
    expect(h.service.status().kind).toBe("recovery-link");
    expect(h.sync.linkAccount).not.toHaveBeenCalled();
    expect(h.fetch).not.toHaveBeenCalled();
    await h.service.resolveRecoveryLink(true);
    expect(h.service.status().kind).toBe("signed-in");
    expect(h.sync.linkAccount).toHaveBeenCalledTimes(1);
  });

  it("marks the stored session while it replaces a recovery code, and clears the mark once linked", async () => {
    const h = harness({ recovery: true });
    let during: string | null = null;
    h.sync.linkAccount.mockImplementation(async () => {
      during = h.storage.getItem(ACCOUNT_SESSION_STORAGE_KEY);
      return "linked";
    });
    await h.service.open();
    await h.service.emailStart("me@example.com");
    await h.service.emailVerify("123456");
    await h.service.resolveRecoveryLink(true);
    expect(JSON.parse(during ?? "{}")).toMatchObject({ pendingReplace: true, replacesCode: RECOVERY_CODE });
    const settled = JSON.parse(h.storage.getItem(ACCOUNT_SESSION_STORAGE_KEY) ?? "{}");
    expect(settled.pendingReplace).toBeUndefined();
    expect(settled.replacesCode).toBeUndefined();
  });

  it("asks about the stored recovery code even when this tab's sync has not caught up with it", async () => {
    const h = harness();
    // Another tab joined a code: storage has it, this tab's sync does not know yet.
    h.storage.setItem(SYNC_CODE_STORAGE_KEY, RECOVERY_CODE);
    await h.service.open();
    await h.service.emailStart("me@example.com");
    await h.service.emailVerify("123456");
    expect(h.service.status().kind).toBe("recovery-link");
    expect(h.service.recoveryCode()).toBe(RECOVERY_CODE);
    expect(h.sync.linkAccount).not.toHaveBeenCalled();
    await h.service.resolveRecoveryLink(true);
    expect(h.sync.linkAccount).toHaveBeenCalledWith(expect.objectContaining({ token: TOKEN }), RECOVERY_CODE);
  });

  it("keeping the recovery code ends the sign-in and leaves sync alone", async () => {
    const h = harness({ recovery: true });
    await h.service.open();
    await h.service.emailStart("me@example.com");
    await h.service.emailVerify("123456");
    await h.service.resolveRecoveryLink(false);
    expect(h.service.status().kind).toBe("signed-out");
    expect(h.sync.linkAccount).not.toHaveBeenCalled();
    expect(h.sync.unlinkAccount).not.toHaveBeenCalled();
    expect(h.clerk.signOut).toHaveBeenCalled();
  });

  it("handles a provider return only when the URL carries the marker", async () => {
    const normal = harness();
    await normal.service.open();
    expect(normal.clerk.port.finishRedirect).not.toHaveBeenCalled();

    const back = harness();
    back.url = "https://game.test/account?mc-account=return&__clerk_status=verified";
    await back.service.open();
    expect(back.clerk.port.finishRedirect).toHaveBeenCalledTimes(1);
    expect(back.replaceUrl).toHaveBeenCalledWith("https://game.test/account");
    expect(back.service.status().kind).toBe("signed-in");
  });

  it("sends the player to the provider and back to a marked return URL", async () => {
    const h = harness();
    await h.service.open();
    await h.service.signInWith("discord");
    expect(h.clerk.port.startOAuth).toHaveBeenCalledWith(
      "oauth_discord",
      "https://game.test/account?mc-account=return",
    );
    expect(h.goTo).toHaveBeenCalledExactlyOnceWith("https://provider.test/sign-in");
    expect(h.service.status()).toEqual({ kind: "signing-in", method: "discord" });
  });

  it("device actions map to the routes", async () => {
    const other = "d".repeat(16);
    const h = harness({
      stored: true,
      routes: (url, init) => {
        const list = { devices: SESSION.devices, currentDeviceId: DEVICE_ID };
        if (url.endsWith(`/auth/devices/${other}`) && init.method === "PATCH") return jsonResponse(200, list);
        if (url.endsWith(`/auth/devices/${other}`) && init.method === "DELETE") return jsonResponse(204);
        if (url.endsWith("/auth/devices?others=1")) return jsonResponse(200, list);
        return undefined;
      },
    });
    await h.service.open();
    await h.service.renameDevice(other, "Deck");
    await h.service.signOutDevice(other);
    await h.service.signOutOthers();
    const calls = h.fetch.mock.calls.map(
      ([url, init]) => `${init.method ?? "GET"} ${String(url).replace("https://sync.test", "")}`,
    );
    expect(calls).toContain(`PATCH /auth/devices/${other}`);
    expect(calls).toContain(`DELETE /auth/devices/${other}`);
    expect(calls).toContain("DELETE /auth/devices?others=1");
    expect(h.service.status().kind).toBe("signed-in");
  });

  it("says a refused sign-in hit the network's daily limit, and Try again goes back to the ways in", async () => {
    const limited = jsonResponse(429, { reason: "rate-limited", error: "x" });
    const h = harness({
      routes: (url, init) => (url.endsWith("/auth/session") && init.method === "POST" ? limited : undefined),
    });
    await h.service.open();
    await h.service.emailStart("me@example.com");
    await h.service.emailVerify("123456");
    expect(h.service.status()).toMatchObject({ kind: "error", code: "sign-in-limit" });
    expect(h.sync.linkAccount).not.toHaveBeenCalled();
    await h.service.open();
    expect(h.service.status().kind).toBe("signed-out");
  });

  it("says a refused device request hit the hourly request limit", async () => {
    const h = harness({
      stored: true,
      routes: (url) =>
        url.endsWith("/auth/devices") ? jsonResponse(429, { reason: "rate-limited", error: "x" }) : undefined,
    });
    await h.service.open();
    expect(h.service.status()).toMatchObject({ kind: "error", code: "request-limit" });
    expect(h.storage.map.has(ACCOUNT_SESSION_STORAGE_KEY)).toBe(true);
  });

  it("leaves other failures uncoded, with the service's message", async () => {
    const h = harness({
      stored: true,
      routes: (url) =>
        url.endsWith("/auth/devices") ? jsonResponse(400, { reason: "bad-request", error: "Nope." }) : undefined,
    });
    await h.service.open();
    expect(h.service.status()).toEqual({ kind: "error", message: "Nope." });
  });

  it("a failed provider start, then Try again, shows the ways in again (Clerk already loaded)", async () => {
    const h = harness();
    await h.service.open();
    (h.clerk.port.startOAuth as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error("blocked"));
    await h.service.signInWith("google");
    expect(h.service.status()).toMatchObject({ kind: "error", message: "blocked" });
    await h.service.open();
    expect(h.service.status().kind).toBe("signed-out");
    // Leaving the page and coming back is the same open().
    (h.clerk.port.startOAuth as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error("blocked"));
    await h.service.signInWith("discord");
    await h.service.open();
    expect(h.service.status().kind).toBe("signed-out");
  });

  it("a refused email code, a failed send and a failed session trade each recover through open()", async () => {
    const h = harness({
      routes: (url, init) =>
        url.endsWith("/auth/session") && init.method === "POST" ? jsonResponse(500, { error: "x" }) : undefined,
    });
    await h.service.open();
    (h.clerk.port.emailStart as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error("no mail"));
    await h.service.emailStart("me@example.com");
    expect(h.service.status().kind).toBe("error");
    await h.service.open();
    expect(h.service.status().kind).toBe("signed-out");
    await h.service.emailStart("me@example.com");
    (h.clerk.port.emailVerify as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error("wrong code"));
    await h.service.emailVerify("000000");
    expect(h.service.status()).toMatchObject({ kind: "error", message: "wrong code" });
    await h.service.open();
    expect(h.service.status().kind).toBe("signed-out");
    await h.service.emailStart("me@example.com");
    await h.service.emailVerify("123456");
    expect(h.service.status()).toMatchObject({ kind: "error", code: "unreachable" });
    await h.service.open();
    expect(h.service.status().kind).toBe("signed-out");
  });

  it("a signed-in error goes back to the device list on open(), even offline", async () => {
    let limited = false;
    const h = harness({
      stored: true,
      routes: (url) =>
        limited && url.endsWith("/auth/devices")
          ? jsonResponse(429, { reason: "rate-limited", error: "x" })
          : undefined,
    });
    await h.service.open();
    limited = true;
    await h.service.refreshDevices();
    expect(h.service.status()).toMatchObject({ kind: "error", code: "request-limit" });
    h.online = false;
    await h.service.open();
    const status = h.service.status();
    expect(status.kind === "signed-in" && status.devices.length).toBe(2);
  });

  it("gives the service's own failures codes the page can word", async () => {
    const disabled = harness({
      routes: (url, init) =>
        url.endsWith("/auth/session") && init.method === "POST" ? jsonResponse(503, { reason: "disabled" }) : undefined,
    });
    await disabled.service.open();
    await disabled.service.emailStart("me@example.com");
    await disabled.service.emailVerify("1");
    // A service with accounts off is "unavailable", not an error.
    expect(disabled.service.status().kind).toBe("unavailable");

    const noSession = harness();
    await noSession.service.open();
    await noSession.service.emailStart("me@example.com");
    (noSession.clerk.port as { session: unknown }).session = null;
    await noSession.service.emailVerify("1");
    expect(noSession.service.status()).toMatchObject({ kind: "error", code: "sign-in-incomplete" });

    const blocked = harness();
    blocked.storage.setItem = () => {
      throw new Error("denied");
    };
    await blocked.service.open();
    await blocked.service.emailStart("me@example.com");
    await blocked.service.emailVerify("1");
    expect(blocked.service.status()).toMatchObject({ kind: "error", code: "storage-blocked" });
    expect(
      blocked.fetch.mock.calls.some(([url, init]) => String(url).endsWith("/auth/session") && init.method === "DELETE"),
    ).toBe(true);
  });

  it("a marked return strips the marker from the address whatever else open() does", async () => {
    for (const options of [{ stored: true }, { key: undefined }]) {
      const h = harness(options);
      h.url = "https://game.test/account?mc-account=return&__clerk_status=verified&keep=1";
      await h.service.open();
      expect(h.replaceUrl).toHaveBeenCalledWith("https://game.test/account?keep=1");
    }
  });

  describe("a provider return", () => {
    const RETURN = "https://game.test/account?mc-account=return&__clerk_status=verified";

    it("keeps the marker offline and finishes the return on Try again", async () => {
      const h = harness();
      h.url = RETURN;
      h.online = false;
      await h.service.open();
      expect(h.service.status().kind).toBe("offline");
      expect(h.replaceUrl).not.toHaveBeenCalled();
      h.online = true;
      await h.service.open();
      expect(h.clerk.port.finishRedirect).toHaveBeenCalledTimes(1);
      expect(h.replaceUrl).toHaveBeenCalledWith("https://game.test/account");
      expect(h.service.status().kind).toBe("signed-in");
    });

    it("keeps the marker when the SDK fails to load", async () => {
      const h = harness();
      h.url = RETURN;
      h.loadClerk.mockRejectedValueOnce(new Error("chunk"));
      await h.service.open();
      expect(h.service.status().kind).toBe("offline");
      expect(h.replaceUrl).not.toHaveBeenCalled();
      await h.service.open();
      expect(h.service.status().kind).toBe("signed-in");
    });

    it("keeps the marker after a dropped connection but drops it after Clerk's own refusal", async () => {
      const dropped = harness();
      dropped.url = RETURN;
      (dropped.clerk.port.finishRedirect as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new TypeError("network"));
      await dropped.service.open();
      expect(dropped.service.status().kind).toBe("error");
      expect(dropped.replaceUrl).not.toHaveBeenCalled();

      const refused = harness();
      refused.url = RETURN;
      (refused.clerk.port.finishRedirect as ReturnType<typeof vi.fn>).mockRejectedValueOnce({
        errors: [{ message: "expired" }],
      });
      await refused.service.open();
      expect(refused.service.status().kind).toBe("error");
      expect(refused.replaceUrl).toHaveBeenCalledWith("https://game.test/account");
    });

    it("trades the session when Clerk says the player is already signed in", async () => {
      const h = harness();
      h.url = RETURN;
      (h.clerk.port.finishRedirect as ReturnType<typeof vi.fn>).mockRejectedValueOnce({
        errors: [{ code: "session_exists", message: "You're already signed in." }],
      });
      await h.service.open();
      expect(h.service.status().kind).toBe("signed-in");
      expect(h.replaceUrl).toHaveBeenCalledWith("https://game.test/account");
    });
  });

  describe("a Clerk session this attempt did not make", () => {
    const sessionExists = { errors: [{ code: "session_exists" }] };
    const traded = (h: Harness) =>
      h.fetch.mock.calls.filter(([url, init]) => String(url).endsWith("/auth/session") && init.method === "POST");

    it("is ended, not traded, and the provider press starts again", async () => {
      const h = harness();
      vi.mocked(h.clerk.port.startOAuth).mockRejectedValueOnce(sessionExists);
      await h.service.signInWith("google");
      expect(h.clerk.signOut).toHaveBeenCalledTimes(1);
      expect(h.clerk.port.startOAuth).toHaveBeenCalledTimes(2);
      expect(h.goTo).toHaveBeenCalledExactlyOnceWith("https://provider.test/sign-in");
      expect(traded(h)).toHaveLength(0);
      expect(h.service.status()).toEqual({ kind: "signing-in", method: "google" });
    });

    it("is ended, not traded, and the email code is sent", async () => {
      const h = harness();
      vi.mocked(h.clerk.port.emailStart).mockRejectedValueOnce(sessionExists);
      await h.service.emailStart("me@example.com");
      expect(h.clerk.signOut).toHaveBeenCalledTimes(1);
      expect(h.clerk.port.emailStart).toHaveBeenCalledTimes(2);
      expect(traded(h)).toHaveLength(0);
      expect(h.service.status()).toEqual({ kind: "signing-in", method: "email", emailSentTo: "me@example.com" });
    });

    it.each(["google", "email"] as const)("refuses the %s press when the sign-out can't be proven", async (how) => {
      const h = harness();
      const start = vi.mocked(how === "email" ? h.clerk.port.emailStart : h.clerk.port.startOAuth);
      start.mockRejectedValueOnce(sessionExists);
      h.clerk.signOut.mockRejectedValueOnce(new Error("offline"));
      await (how === "email" ? h.service.emailStart("me@example.com") : h.service.signInWith(how));
      expect(h.service.status()).toMatchObject({ kind: "error", code: "sign-in-incomplete" });
      expect(start).toHaveBeenCalledTimes(1);
      expect(h.goTo).not.toHaveBeenCalled();
      expect(traded(h)).toHaveLength(0);
    });

    it("starts again only once", async () => {
      const h = harness();
      vi.mocked(h.clerk.port.startOAuth).mockRejectedValue(sessionExists);
      await h.service.signInWith("google");
      expect(h.clerk.port.startOAuth).toHaveBeenCalledTimes(2);
      expect(h.service.status().kind).toBe("error");
      expect(traded(h)).toHaveLength(0);
    });

    it("starts nothing more when cancelled during the sign-out", async () => {
      const h = harness();
      vi.mocked(h.clerk.port.startOAuth).mockRejectedValueOnce(sessionExists);
      let ended = (): void => undefined;
      h.clerk.signOut.mockImplementationOnce(() => new Promise<undefined>((r) => (ended = () => r(undefined))));
      const press = h.service.signInWith("google");
      await vi.waitFor(() => expect(h.clerk.signOut).toHaveBeenCalled());
      h.service.cancelSignIn();
      ended();
      await press;
      expect(h.clerk.port.startOAuth).toHaveBeenCalledTimes(1);
      expect(h.service.status()).toEqual({ kind: "signed-out" });
    });

    it("costs a sign-in cut short before our server one more press", async () => {
      let down = true;
      const h = harness({
        routes: (url, init) =>
          down && url.endsWith("/auth/session") && init.method === "POST"
            ? jsonResponse(500, { error: "x" })
            : undefined,
      });
      await h.service.emailStart("me@example.com");
      await h.service.emailVerify("123456");
      expect(h.service.status()).toMatchObject({ kind: "error", code: "unreachable" });
      down = false;
      vi.mocked(h.clerk.port.emailStart).mockRejectedValueOnce(sessionExists);
      await h.service.open();
      await h.service.emailStart("me@example.com");
      await h.service.emailVerify("654321");
      expect(h.service.status().kind).toBe("signed-in");
    });
  });

  it('exposes the recovery code for "Show the code first"', () => {
    expect(harness({ recovery: true }).service.recoveryCode()).toBe("ABCDEFGHJKMNPQRSTUVWXYZ23");
    expect(harness().service.recoveryCode()).toBeNull();
  });

  describe("sign-out wait", () => {
    afterEach(() => vi.useRealTimers());

    it("goes on after about three seconds when the Worker does not answer the DELETE", async () => {
      vi.useFakeTimers();
      const h = harness({ stored: true });
      h.fetch.mockImplementation(() => new Promise(() => undefined));
      const done = h.service.signOut(true);
      await vi.advanceTimersByTimeAsync(3100);
      await done;
      expect(h.service.status().kind).toBe("signed-out");
      expect(h.storage.map.has(ACCOUNT_SESSION_STORAGE_KEY)).toBe(false);
    });
  });

  describe("one operation at a time", () => {
    it("is busy while an operation runs, refuses a second one, and clears when it ends", async () => {
      const h = harness({ stored: true });
      await h.service.open();
      let release!: (value: Response) => void;
      h.fetch.mockImplementationOnce(() => new Promise<Response>((r) => (release = r)));
      const changes = vi.fn();
      h.service.onChange(changes);
      expect(h.service.busy()).toBe(false);
      const deleting = h.service.deleteAccount();
      expect(h.service.busy()).toBe(true);
      expect(changes).toHaveBeenCalled();
      const calls = h.fetch.mock.calls.length;
      await h.service.signOut(true);
      await h.service.signOutOthers();
      await h.service.deleteAccount();
      expect(h.fetch.mock.calls.length).toBe(calls);
      expect(h.service.status().kind).toBe("signed-in");
      release(jsonResponse(200, { deleted: true }));
      await deleting;
      expect(h.service.busy()).toBe(false);
      expect(h.service.status()).toEqual({ kind: "signed-out", deleted: true });
    });

    it("sync's own sign-out (a token it already cleared) is not refused while another operation runs", async () => {
      const h = harness({ stored: true });
      await h.service.open();
      let release!: (value: Response) => void;
      h.fetch.mockImplementationOnce(() => new Promise<Response>((r) => (release = r)));
      const deleting = h.service.deleteAccount();
      expect(h.service.busy()).toBe(true);
      const other = `mca.${ACCOUNT_ID}.${"e".repeat(16)}.${"t".repeat(43)}`;
      await h.service.signOut(true, other);
      const revoked = h.fetch.mock.calls
        .filter(([, init]) => (init as RequestInit | undefined)?.method === "DELETE")
        .map(([, init]) => new Headers((init as RequestInit).headers).get("authorization"));
      expect(revoked).toContain(`Bearer ${other}`);
      // Not this device's own session: it stays signed in.
      expect(loadAccountSession(h.storage)?.token).toBe(TOKEN);
      release(jsonResponse(200, { deleted: true }));
      await deleting;
    });

    it("Cancel during an email send lets go of the sign-in at once, so a new one is not refused", async () => {
      const h = harness();
      await h.service.open();
      const sent = new Promise<void>(() => undefined);
      vi.mocked(h.clerk.port.emailStart).mockReturnValueOnce(sent);
      void h.service.emailStart("me@example.com");
      await vi.waitFor(() => expect(h.clerk.port.emailStart).toHaveBeenCalled());
      expect(h.service.busy()).toBe(true);
      h.service.cancelSignIn();
      expect(h.service.busy()).toBe(false);
    });
  });

  describe("Cancel during a sign-in", () => {
    const deferred = <T>() => {
      let resolve!: (value: T) => void;
      const promise = new Promise<T>((r) => (resolve = r));
      return { promise, resolve };
    };

    it("an email send that answers after Cancel leaves the ways in", async () => {
      const h = harness();
      await h.service.open();
      const sent = deferred<void>();
      vi.mocked(h.clerk.port.emailStart).mockReturnValueOnce(sent.promise);
      const start = h.service.emailStart("me@example.com");
      await vi.waitFor(() => expect(h.clerk.port.emailStart).toHaveBeenCalled());
      h.service.cancelSignIn();
      sent.resolve();
      await start;
      expect(h.service.status()).toEqual({ kind: "signed-out" });
    });

    it("a session trade that answers after Cancel keeps nothing, links nothing and revokes the session", async () => {
      const made = deferred<Response>();
      const h = harness();
      h.fetch.mockImplementationOnce(() => made.promise);
      await h.service.open();
      await h.service.emailStart("me@example.com");
      const verify = h.service.emailVerify("123456");
      await vi.waitFor(() => expect(h.fetch).toHaveBeenCalledTimes(1));
      h.service.cancelSignIn();
      made.resolve(jsonResponse(201, SESSION));
      await verify;
      expect(h.service.status()).toEqual({ kind: "signed-out" });
      expect(loadAccountSession(h.storage)).toBeNull();
      expect(h.sync.linkAccount).not.toHaveBeenCalled();
      const revoke = h.fetch.mock.calls.find(([, init]) => (init as RequestInit | undefined)?.method === "DELETE");
      expect(String(revoke?.[0])).toBe("https://sync.test/auth/session");
      expect(new Headers((revoke![1] as RequestInit).headers).get("authorization")).toBe(`Bearer ${TOKEN}`);
    });

    it("Cancel during a sync link keeps the fence up until the link and its undo settle, then a new sign-in runs", async () => {
      const h = harness();
      await h.service.open();
      const linkA = deferred<AccountLinkResult>();
      h.sync.linkAccount.mockImplementationOnce(() => linkA.promise);
      await h.service.emailStart("me@example.com");
      const a = h.service.emailVerify("123456");
      await vi.waitFor(() => expect(h.sync.linkAccount).toHaveBeenCalledTimes(1));
      expect(loadAccountSession(h.storage)?.token).toBe(TOKEN);
      h.service.cancelSignIn();

      // The sign-in page is back at once, but nothing that touches the link runs beside A's late link.
      expect(h.service.status()).toEqual({ kind: "signed-out" });
      expect(h.service.busy()).toBe(true);
      const fetches = h.fetch.mock.calls.length;
      await h.service.emailStart("me@example.com");
      await h.service.signOut(true);
      await h.service.resolveRecoveryLink(true);
      expect(h.clerk.port.emailStart).toHaveBeenCalledTimes(1);
      expect(h.fetch.mock.calls.length).toBe(fetches);
      expect(h.sync.unlinkAccount).not.toHaveBeenCalled();
      expect(h.service.busy()).toBe(true);

      linkA.resolve("linked");
      await vi.waitFor(() => expect(h.service.busy()).toBe(false));
      // A's link was undone before the fence came down.
      expect(h.sync.unlinkAccount).toHaveBeenCalledTimes(1);
      await a;

      // A second sign-in (B) now runs and keeps its own session.
      const deviceB = "e".repeat(16);
      const tokenB = `mca.${ACCOUNT_ID}.${deviceB}.${"t".repeat(43)}`;
      h.fetch.mockImplementationOnce(async () =>
        jsonResponse(201, { ...SESSION, sessionToken: tokenB, currentDeviceId: deviceB }),
      );
      await h.service.emailStart("me@example.com");
      await h.service.emailVerify("123456");

      expect(h.service.status().kind).toBe("signed-in");
      expect(loadAccountSession(h.storage)?.token).toBe(tokenB);
      expect(h.sync.linkAccount).toHaveBeenCalledTimes(2);
      expect((h.sync.linkAccount.mock.calls[1]![0] as { token: string }).token).toBe(tokenB);
      expect(h.sync.unlinkAccount).toHaveBeenCalledTimes(1);
      const revoked = h.fetch.mock.calls
        .filter(([, init]) => (init as RequestInit | undefined)?.method === "DELETE")
        .map(([, init]) => new Headers((init as RequestInit).headers).get("authorization"));
      expect(revoked).toEqual([`Bearer ${TOKEN}`]);
    });

    it("Cancel during a sync link lets go of the fence before the slow revoke answers", async () => {
      const h = harness();
      await h.service.open();
      const linkA = deferred<AccountLinkResult>();
      h.sync.linkAccount.mockImplementationOnce(() => linkA.promise);
      await h.service.emailStart("me@example.com");
      const a = h.service.emailVerify("123456");
      await vi.waitFor(() => expect(h.sync.linkAccount).toHaveBeenCalledTimes(1));
      h.service.cancelSignIn();
      h.fetch.mockImplementationOnce(() => new Promise<Response>(() => undefined));
      linkA.resolve("linked");
      await vi.waitFor(() => expect(h.service.busy()).toBe(false));
      expect(h.sync.unlinkAccount).toHaveBeenCalledTimes(1);
      void a;
    });

    it("a cancelled sign-in whose sync link answers late, with no newer sign-in, undoes its own link", async () => {
      const h = harness();
      await h.service.open();
      const linkA = deferred<AccountLinkResult>();
      h.sync.linkAccount.mockImplementationOnce(() => linkA.promise);
      await h.service.emailStart("me@example.com");
      const a = h.service.emailVerify("123456");
      await vi.waitFor(() => expect(h.sync.linkAccount).toHaveBeenCalledTimes(1));
      h.service.cancelSignIn();
      linkA.resolve("linked");
      await a;
      expect(h.service.status()).toEqual({ kind: "signed-out" });
      expect(loadAccountSession(h.storage)).toBeNull();
      expect(h.sync.unlinkAccount).toHaveBeenCalledTimes(1);
      const revoke = h.fetch.mock.calls.find(([, init]) => (init as RequestInit | undefined)?.method === "DELETE");
      expect(new Headers((revoke![1] as RequestInit).headers).get("authorization")).toBe(`Bearer ${TOKEN}`);
    });

    it("a cancelled sign-in that had replaced a recovery code asks sync to link that code again", async () => {
      const h = harness({ recovery: true });
      await h.service.open();
      const linkA = deferred<AccountLinkResult>();
      h.sync.linkAccount.mockImplementationOnce(() => linkA.promise);
      await h.service.emailStart("me@example.com");
      await h.service.emailVerify("123456");
      const a = h.service.resolveRecoveryLink(true);
      await vi.waitFor(() => expect(h.sync.linkAccount).toHaveBeenCalledTimes(1));
      h.sync.recovery = false;
      h.service.cancelSignIn();
      linkA.resolve("linked");
      await a;
      expect(h.service.status()).toEqual({ kind: "signed-out" });
      expect(loadAccountSession(h.storage)).toBeNull();
      expect(h.sync.unlinkAccount).toHaveBeenCalledWith(TOKEN, "ABCDEFGHJKMNPQRSTUVWXYZ23");
    });

    it("a sign-in after a cancelled one still finishes", async () => {
      const h = harness();
      await h.service.open();
      const sent = deferred<void>();
      vi.mocked(h.clerk.port.emailStart).mockReturnValueOnce(sent.promise);
      const first = h.service.emailStart("me@example.com");
      await vi.waitFor(() => expect(h.clerk.port.emailStart).toHaveBeenCalled());
      h.service.cancelSignIn();
      sent.resolve();
      await first;
      await h.service.emailStart("me@example.com");
      await h.service.emailVerify("123456");
      expect(h.service.status().kind).toBe("signed-in");
      expect(loadAccountSession(h.storage)?.token).toBe(TOKEN);
      expect(h.sync.linkAccount).toHaveBeenCalledTimes(1);
    });
  });

  describe("the session another tab stored (PR #1423 review)", () => {
    const OTHER = `mca.${ACCOUNT_ID}.${"e".repeat(16)}.${"t".repeat(43)}`;
    const storeSession = (h: Harness, token: string) =>
      h.storage.setItem(
        ACCOUNT_SESSION_STORAGE_KEY,
        JSON.stringify({ token, accountId: ACCOUNT_ID, spaceId: SPACE_ID, dataKey: DATA_KEY }),
      );
    const bearers = (h: Harness, method: string) =>
      h.fetch.mock.calls
        .filter(([, init]) => ((init as RequestInit | undefined)?.method ?? "GET") === method)
        .map(([, init]) => new Headers((init as RequestInit).headers).get("authorization"));

    it("a 401 for this tab's older session leaves the newer session another tab stored", async () => {
      const h = harness({
        stored: true,
        routes: (url) =>
          url.endsWith("/auth/devices") ? jsonResponse(401, { reason: "unauthorized", error: "x" }) : undefined,
      });
      storeSession(h, OTHER);
      await h.service.refreshDevices();
      expect(loadAccountSession(h.storage)?.token).toBe(OTHER);
      expect(h.sync.unlinkAccount).toHaveBeenCalledWith(TOKEN);
    });

    it("open() follows the session stored now: a newer one is the one refreshed, a cleared one reads signed out", async () => {
      const h = harness({ stored: true });
      storeSession(h, OTHER);
      await h.service.open();
      expect(h.service.status().kind).toBe("signed-in");
      expect(bearers(h, "GET")).toEqual([`Bearer ${OTHER}`]);
      h.storage.removeItem(ACCOUNT_SESSION_STORAGE_KEY);
      await h.service.open();
      expect(h.service.status()).toEqual({ kind: "signed-out" });
    });

    // With operations one at a time (`#solo`), open() does not take up another tab's session while one runs: the
    // answer comes back for the session the operation started with, acts only on that one (`#holds`), and the stored
    // session is followed at the next open().
    /** A's call held until released while B, another tab's sign-in, is stored; open() meanwhile leaves A in place. */
    const heldForA = async (start: (h: Harness) => Promise<void>) => {
      const h = harness({ stored: true });
      let answer!: (response: Response) => void;
      h.fetch.mockImplementationOnce(() => new Promise<Response>((resolve) => (answer = resolve)));
      const call = start(h);
      await vi.waitFor(() => expect(h.fetch).toHaveBeenCalledTimes(1));
      storeSession(h, OTHER);
      await h.service.open();
      expect(h.fetch).toHaveBeenCalledTimes(1);
      return { h, call, answer };
    };

    it("a 401 for the session an operation started with ends only that one; the stored newer one is followed next", async () => {
      const { h, call, answer } = await heldForA((h) => h.service.refreshDevices());
      answer(jsonResponse(401, { reason: "unauthorized", error: "x" }));
      await call;
      expect(loadAccountSession(h.storage)?.token).toBe(OTHER);
      expect(h.sync.unlinkAccount).toHaveBeenCalledWith(TOKEN);
      await h.service.open();
      expect(h.service.status().kind).toBe("signed-in");
      expect(bearers(h, "GET")).toEqual([`Bearer ${TOKEN}`, `Bearer ${OTHER}`]);
    });

    it("a device list answered for the session an operation started with is that session's; the newer one is followed next", async () => {
      const { h, call, answer } = await heldForA((h) => h.service.refreshDevices());
      answer(jsonResponse(200, { devices: SESSION.devices, currentDeviceId: DEVICE_ID }));
      await call;
      expect(h.service.status().kind).toBe("signed-in");
      await h.service.open();
      expect(bearers(h, "GET")).toEqual([`Bearer ${TOKEN}`, `Bearer ${OTHER}`]);
      expect(loadAccountSession(h.storage)?.token).toBe(OTHER);
    });

    it("deleting the session an operation started with leaves the newer one another tab stored", async () => {
      const { h, call, answer } = await heldForA((h) => h.service.deleteAccount());
      answer(jsonResponse(200, { deleted: true }));
      await call;
      expect(h.service.status()).toEqual({ kind: "signed-out", deleted: true });
      expect(loadAccountSession(h.storage)?.token).toBe(OTHER);
      expect(h.sync.unlinkAccount).toHaveBeenCalledWith(TOKEN);
    });

    it("a session another tab stores while the old one unlinks is taken up once that ends", async () => {
      const h = harness({
        stored: true,
        routes: (url, init) =>
          url.endsWith("/auth/devices") && String(new Headers(init?.headers).get("authorization")) === `Bearer ${TOKEN}`
            ? jsonResponse(401, { reason: "unauthorized", error: "x" })
            : undefined,
      });
      let unlinked!: () => void;
      h.sync.unlinkAccount.mockImplementationOnce(() => new Promise<void>((resolve) => (unlinked = resolve)));
      const leaving = h.service.refreshDevices();
      await vi.waitFor(() => expect(h.sync.unlinkAccount).toHaveBeenCalledWith(TOKEN));
      storeSession(h, OTHER);
      // Busy while the old session unlinks: the page doesn't follow the stored one yet (PR #1430).
      await h.service.open();
      unlinked();
      await leaving;
      expect(loadAccountSession(h.storage)?.token).toBe(OTHER);
      await h.service.open();
      expect(h.service.status().kind).toBe("signed-in");
      expect(bearers(h, "GET").at(-1)).toBe(`Bearer ${OTHER}`);
    });

    it("sync's sign-out revokes the session it names, even one this service never held", async () => {
      const h = harness();
      await h.service.signOut(true, TOKEN);
      expect(bearers(h, "DELETE")).toEqual([`Bearer ${TOKEN}`]);
      expect(h.sync.unlinkAccount).not.toHaveBeenCalled();
    });
  });

  describe("sync did not link the sign-in (PR #1423 review)", () => {
    const signInReplacing = async (h: Harness) => {
      await h.service.open();
      await h.service.emailStart("me@example.com");
      await h.service.emailVerify("123456");
      await h.service.resolveRecoveryLink(true);
    };
    const revoked = (h: Harness) =>
      h.fetch.mock.calls
        .filter(([, init]) => (init as RequestInit | undefined)?.method === "DELETE")
        .map(([, init]) => new Headers((init as RequestInit).headers).get("authorization"));

    it("the tabs' lock refused: the session is not kept or left open, and the page says to try again", async () => {
      const h = harness({ recovery: true });
      h.sync.linkAccount.mockResolvedValueOnce("unavailable");
      await signInReplacing(h);
      expect(h.sync.linkAccount).toHaveBeenCalledWith(
        expect.objectContaining({ token: TOKEN }),
        "ABCDEFGHJKMNPQRSTUVWXYZ23",
      );
      expect(h.service.status()).toMatchObject({ kind: "error", code: "sync-busy" });
      // No code beside an unmarked session: nothing at the next start reads as a finished switch.
      expect(loadAccountSession(h.storage)).toBeNull();
      expect(revoked(h)).toEqual([`Bearer ${TOKEN}`]);
    });

    it("a browser with no Web Locks says so, and keeps nothing", async () => {
      const h = harness({ recovery: true });
      h.sync.linkAccount.mockResolvedValueOnce("no-locks");
      await signInReplacing(h);
      expect(h.service.status()).toMatchObject({ kind: "error", code: "no-tab-locks" });
      expect(loadAccountSession(h.storage)).toBeNull();
      expect(revoked(h)).toEqual([`Bearer ${TOKEN}`]);
    });

    it("another tab's link change with no session of its own: the page says sync changed", async () => {
      const h = harness();
      h.sync.linkAccount.mockResolvedValueOnce("superseded");
      await h.service.open();
      await h.service.emailStart("me@example.com");
      await h.service.emailVerify("123456");
      expect(h.service.status()).toMatchObject({ kind: "error", code: "sync-changed" });
      expect(loadAccountSession(h.storage)).toBeNull();
      expect(revoked(h)).toEqual([`Bearer ${TOKEN}`]);
    });

    it("another tab's sign-in stored meanwhile: it stands, and the page shows it as signed in", async () => {
      const h = harness();
      const token = `mca.${ACCOUNT_ID}.${"e".repeat(16)}.${"t".repeat(43)}`;
      const newer = JSON.stringify({ token, accountId: ACCOUNT_ID, spaceId: SPACE_ID, dataKey: DATA_KEY });
      h.sync.linkAccount.mockImplementationOnce(async () => {
        h.storage.setItem(ACCOUNT_SESSION_STORAGE_KEY, newer);
        return "superseded";
      });
      await h.service.open();
      await h.service.emailStart("me@example.com");
      await h.service.emailVerify("123456");
      expect(h.sync.linkAccount).toHaveBeenCalledWith(expect.objectContaining({ token: TOKEN }), null);
      expect(h.service.status()).toMatchObject({ kind: "signed-in", accountId: ACCOUNT_ID });
      expect(h.storage.getItem(ACCOUNT_SESSION_STORAGE_KEY)).toBe(newer);
      expect(revoked(h)).toEqual([`Bearer ${TOKEN}`]);
      expect(h.sync.unlinkAccount).not.toHaveBeenCalled();
    });
  });

  it("recognizes only marked URLs as a callback", () => {
    expect(isClerkCallbackUrl("https://game.test/")).toBe(false);
    expect(isClerkCallbackUrl("https://game.test/account?mc-account=return")).toBe(true);
    expect(isClerkCallbackUrl("https://game.test/?__clerk_status=verified")).toBe(true);
  });
});
