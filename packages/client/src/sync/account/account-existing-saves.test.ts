/**
 * Signing in on a device that already has saves (issue #1159): nothing is mixed into the account, or removed from the
 * device, before the player says so. The real account and sync services over an in-memory Worker, for every way in: an
 * email code, a provider's return, an installed app's code, and each of them over a recovery-code link.
 */
import { describe, expect, test, vi } from "vitest";
import { beginAppSignIn } from "./app-sign-in.js";
import { AccountService } from "./account-service.js";
import { ACCOUNT_SESSION_STORAGE_KEY, accountCredentials, loadAccountSession } from "./account-session.js";
import { withCallbackMarker } from "./callback-url.js";
import type { ClerkPort } from "./clerk-port.js";
import { FakeLocal, FakeServer, FakeState } from "../sync-fakes.js";
import { loadSyncCode, saveSyncCode } from "../sync-credentials.js";
import { sealRecord } from "../sync-records.js";
import { MemoryReplaceStaging } from "../sync-replace-staging.js";
import { SyncService, type LinkLocks } from "../sync-service.js";

const CODE = "ABCDEFGHJKMNPQRSTUVWXYZ23";
const ACCOUNT = "a".repeat(32);
const DEVICE = "b".repeat(16);
const SPACE = "c".repeat(32);
const SESSION = {
  token: `mca.${ACCOUNT}.${DEVICE}.${"s".repeat(43)}`,
  accountId: ACCOUNT,
  spaceId: SPACE,
  dataKey: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))),
};

class MapStorage {
  readonly map = new Map<string, string>();
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, value);
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
}

/** Web Locks for one tab: one holder at a time. */
function oneTabLocks(): LinkLocks {
  let tail: Promise<unknown> = Promise.resolve();
  return {
    request: (_name, _options, callback) => {
      const run = tail.then(() => callback(true));
      tail = run.catch(() => undefined);
      return run;
    },
  };
}

type Way = "email" | "provider" | "app";

interface Options {
  /** The account's space already holds a deck and a game from another device. Default true. */
  readonly accountHasSaves?: boolean;
  /** This device holds a deck and a game. Default true. */
  readonly deviceHasSaves?: boolean;
  /** This device syncs with a recovery code. */
  readonly code?: boolean;
}

async function device(options: Options = {}) {
  const storage = new MapStorage();
  if (options.code) saveSyncCode(storage, CODE);
  const local = new FakeLocal();
  if (options.deviceHasSaves ?? true) {
    local.setDeck("mine", "This device's deck", 1000);
    await local.setGame("old-test-game", 12);
  }
  const account = new FakeServer();
  const creds = await accountCredentials(SESSION);
  if (options.accountHasSaves ?? true) {
    await account.foreignWrite(
      creds,
      "db:mc-decks:decks:theirs",
      { id: "theirs", name: "The account's deck", updatedAt: new Date(2000).toISOString() },
      2000,
    );
  }
  // The recovery code's own space, apart from the account's.
  const coded = new FakeServer();
  coded.exists = true;
  const of = (c: { spaceId: string }) => (c.spaceId === SPACE ? account : coded);
  const state = new FakeState();
  const staging = new MemoryReplaceStaging();
  const infoOf = (server: FakeServer) => ({
    cursor: server.cursor,
    bytes: 100,
    maxBytes: 1000,
    records: server.records.size,
    createdAt: server.epoch,
    epoch: server.epoch,
  });
  let infoDown = false;
  const locks = oneTabLocks();
  const net = { online: true };
  const url = { now: "https://game.test/account" };
  // A restart (`fresh`) has its own Web Locks: a killed tab lets go of the ones it held.
  const boot = (fresh = false) => {
    const signedOut: string[] = [];
    const sync = new SyncService({
      api: {
        createSpace: (c) => of(c).api.createSpace(c),
        spaceInfo: async (c) => {
          const server = of(c);
          if (infoDown || server.down) return { ok: false, failure: { kind: "unavailable" } };
          if (!server.exists) return { ok: false, failure: { kind: "not-found" } };
          return { ok: true, info: infoOf(server) };
        },
        deleteSpace: async () => ({ ok: true }),
      },
      storage,
      local,
      state,
      replaceStaging: staging,
      locks: fresh ? oneTabLocks() : locks,
      signOutAccount: async (token) => void signedOut.push(token),
      engineApi: {
        createSpace: (c) => of(c).api.createSpace(c),
        changes: (c, since) => of(c).api.changes(c, since),
        batch: (c, ops) => of(c).api.batch(c, ops),
      },
      onSaveDataChanged: () => () => {},
      accountCredentials: async () => {
        const stored = loadAccountSession(storage);
        return stored ? accountCredentials(stored) : null;
      },
    });
    const revoked: (string | null)[] = [];
    const fetch = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
      if (String(input).endsWith("/auth/session") && init.method === "POST") {
        const wire = { id: DEVICE, name: "Test", platform: "web", createdAt: 1, lastSeen: 2 };
        const { token: sessionToken, ...rest } = SESSION;
        return Response.json({ sessionToken, ...rest, devices: [wire], currentDeviceId: DEVICE }, { status: 201 });
      }
      if (String(input).endsWith("/auth/session") && init.method === "DELETE") {
        revoked.push(new Headers(init.headers).get("authorization"));
        return new Response(null, { status: 204 });
      }
      return Response.json({ reason: "not-found", error: "no" }, { status: 404 });
    });
    const port: ClerkPort = {
      session: { getToken: async () => "clerk-jwt" },
      startOAuth: async () => "https://provider.test/sign-in",
      finishRedirect: async () => undefined,
      emailStart: async () => undefined,
      emailVerify: async () => undefined,
      signOut: async () => undefined,
    };
    const service = (way: Way) =>
      new AccountService({
        storage,
        sync,
        baseUrl: () => "https://sync.test",
        fetch: fetch as unknown as typeof globalThis.fetch,
        publishableKey: way === "app" ? undefined : "pk_test",
        loadClerk: async () => port,
        isOnline: () => net.online,
        device: () => ({ platform: "web", name: "Test" }),
        currentUrl: () => url.now,
        replaceUrl: (next) => void (url.now = next),
        goTo: () => undefined,
        ...(way === "app" ? { app: { site: "https://game.test", openBrowser: async () => true, now: () => 1 } } : {}),
      });
    return { sync, service, revoked, signedOut };
  };
  return {
    storage,
    local,
    account,
    coded,
    state,
    staging,
    boot,
    url,
    net,
    ...boot(),
    setInfoDown: (down: boolean) => void (infoDown = down),
  };
}

type Device = Awaited<ReturnType<typeof device>>;

/** Signs in as a player does, up to the first question about this device's saves (or the end). */
async function signIn(d: Device, way: Way = "email"): Promise<AccountService> {
  await d.sync.start();
  const service = d.service(way);
  if (way === "email") {
    await service.open();
    await service.emailStart("me@example.com");
    await service.emailVerify("123456");
  } else if (way === "provider") {
    // The provider sent the player back to the page.
    d.url.now = withCallbackMarker(d.url.now);
    await service.open();
  } else {
    await beginAppSignIn(d.storage, 1);
    await service.redeemAppCode("ABCD2345");
  }
  if (service.status().kind === "recovery-link") await service.resolveRecoveryLink(true);
  return service;
}

/** Lets a first sync (started, not awaited, by a link) finish. */
const settled = async (d: Device) => {
  await d.sync.syncNow();
};

const deckNames = (d: Device) =>
  [...d.local.values]
    .filter(([key]) => key.startsWith("db:mc-decks:"))
    .map(([, value]) => (value as { name: string }).name)
    .sort();
const MINE = "This device's deck";
const THEIRS = "The account's deck";

const WAYS: readonly { readonly way: Way; readonly code: boolean; readonly name: string }[] = [
  { way: "email", code: false, name: "an email code" },
  { way: "provider", code: false, name: "Google or Discord" },
  { way: "app", code: false, name: "an installed app's code" },
  { way: "email", code: true, name: "an email code, over a recovery code" },
  { way: "provider", code: true, name: "Google or Discord, over a recovery code" },
  { way: "app", code: true, name: "an installed app's code, over a recovery code" },
];

describe.each(WAYS)("signing in with $name on a device that has saves (issue #1159)", ({ way, code }) => {
  test("asks first: nothing is sent to the account, and nothing here changes", async () => {
    const d = await device({ code });
    const before = new Map(d.local.values);
    const service = await signIn(d, way);
    await settled(d);
    expect(d.account.calls.batch).toBe(0);
    expect(d.local.values).toEqual(before);
    expect(service.status()).toMatchObject({
      kind: "existing-saves",
      preview: { device: { games: 1, decks: 1 }, spaceBytes: 100 },
    });
    // Nothing stored yet: another tab, or the next start, must not take the account up before the answer.
    expect(loadAccountSession(d.storage)).toBeNull();
    expect(loadSyncCode(d.storage)).toBe(code ? CODE : null);
  });

  test("replace: the account's saves stand in for this device's, and none of this device's reach the account", async () => {
    const d = await device({ code });
    const service = await signIn(d, way);
    await service.resolveExistingSaves("replace");
    expect(service.status().kind).toBe("signed-in");
    expect(deckNames(d)).toEqual([THEIRS]);
    expect(d.local.gameCommands("old-test-game")).toEqual([]);
    await settled(d);
    expect(d.account.liveCount()).toBe(1);
    expect(loadAccountSession(d.storage)?.token).toBe(SESSION.token);
    expect(loadSyncCode(d.storage)).toBeNull();
    expect(await d.staging.read()).toBeNull();
  });

  test("add: both histories are kept, here and in the account", async () => {
    const d = await device({ code });
    const service = await signIn(d, way);
    await service.resolveExistingSaves("merge");
    await settled(d);
    expect(service.status().kind).toBe("signed-in");
    expect(deckNames(d)).toEqual([THEIRS, MINE].sort());
    expect(d.local.gameCommands("old-test-game")).toHaveLength(12);
    // Two decks and the game's meta, baseline and log.
    expect(d.account.liveCount()).toBe(5);
  });

  test("cancel: not signed in, the server's session ended, the saves and the old link as they were", async () => {
    const d = await device({ code });
    const before = new Map(d.local.values);
    const service = await signIn(d, way);
    await service.resolveExistingSaves("cancel");
    expect(service.status().kind).toBe("signed-out");
    await vi.waitFor(() => expect(d.revoked).toEqual([`Bearer ${SESSION.token}`]));
    await settled(d);
    expect(d.local.values).toEqual(before);
    expect(d.account.calls.batch).toBe(0);
    expect(loadAccountSession(d.storage)).toBeNull();
    expect(loadSyncCode(d.storage)).toBe(code ? CODE : null);
  });

  test("replace that loses its connection: this device's saves come back and it is not signed in", async () => {
    const d = await device({ code });
    const before = new Map(d.local.values);
    const service = await signIn(d, way);
    d.account.down = true;
    await service.resolveExistingSaves("replace");
    expect(service.status()).toMatchObject({ kind: "error", code: "existing-not-replaced" });
    expect(d.local.values).toEqual(before);
    expect(loadAccountSession(d.storage)).toBeNull();
    expect(loadSyncCode(d.storage)).toBe(code ? CODE : null);
    expect(await d.staging.read()).toBeNull();
    d.account.down = false;
    await settled(d);
    expect(d.account.calls.batch).toBe(0);
    await vi.waitFor(() => expect(d.revoked).toEqual([`Bearer ${SESSION.token}`]));
  });

  test("replace cut off by the app closing: the next start puts this device's saves back and stays out of the account", async () => {
    const d = await device({ code });
    const before = new Map(d.local.values);
    const service = await signIn(d, way);
    // The app is closed as the first sync asks for the account's saves: that request never answers.
    let reached = () => {};
    const asking = new Promise<void>((resolve) => (reached = resolve));
    const changes = d.account.api.changes;
    (d.account.api as { changes: typeof changes }).changes = () => {
      reached();
      return new Promise(() => {});
    };
    void service.resolveExistingSaves("replace");
    await asking;
    expect(deckNames(d)).toEqual([]);
    (d.account.api as { changes: typeof changes }).changes = changes;

    const next = d.boot(true);
    await next.sync.start();
    await next.sync.syncNow();
    expect(d.local.values).toEqual(before);
    expect(loadAccountSession(d.storage)).toBeNull();
    expect(loadSyncCode(d.storage)).toBe(code ? CODE : null);
    expect(d.account.calls.batch).toBe(0);
    expect(await d.staging.read()).toBeNull();
    // Its session is ended on the server too.
    expect(next.signedOut).toEqual([SESSION.token]);
  });
});

describe("signing in with nothing to mix", () => {
  test("an account with no saves yet takes this device's without asking", async () => {
    const d = await device({ accountHasSaves: false });
    const service = await signIn(d);
    expect(service.status().kind).toBe("signed-in");
    await settled(d);
    expect(d.account.liveCount()).toBe(4);
  });

  test("a device with no games, campaigns or decks gets the account's without asking", async () => {
    const d = await device({ deviceHasSaves: false });
    d.local.values.set("ls:mc-guide", "seen");
    const service = await signIn(d);
    expect(service.status().kind).toBe("signed-in");
    await settled(d);
    expect(deckNames(d)).toEqual([THEIRS]);
  });

  test("an account that holds only settings takes this device's saves without asking", async () => {
    const d = await device({ accountHasSaves: false });
    await d.account.foreignWrite(await accountCredentials(SESSION), "ls:mc-guide", "seen", 2000);
    const service = await signIn(d);
    expect(service.status().kind).toBe("signed-in");
    await settled(d);
    expect(deckNames(d)).toEqual([MINE]);
    expect(d.local.gameCommands("old-test-game")).toHaveLength(12);
  });

  test("a device with no saves signs in even when the account's space can't be looked at", async () => {
    const d = await device({ deviceHasSaves: false });
    d.setInfoDown(true);
    expect((await signIn(d)).status().kind).toBe("signed-in");
  });
});

describe("a replace whose undo fails too (storage is full)", () => {
  test("says so, links nothing until the next start has restored the saves, then asks again", async () => {
    const d = await device();
    const before = new Map(d.local.values);
    const service = await signIn(d);
    d.account.down = true;
    const apply = d.local.apply;
    d.local.apply = async (write, deleted) => {
      if (write.length > 0) throw new Error("storage is full");
      return apply.call(d.local, write, deleted);
    };
    await service.resolveExistingSaves("replace");
    expect(service.status()).toMatchObject({ kind: "error", code: "saves-not-restored" });
    expect(deckNames(d)).toEqual([]);
    d.account.down = false;
    d.local.apply = apply;

    // Trying again at once: the device looks empty, and must not be linked for its saves to be merged in later.
    await service.emailStart("me@example.com");
    await service.emailVerify("123456");
    expect(service.status()).toMatchObject({ kind: "error", code: "saves-not-restored" });
    expect(loadAccountSession(d.storage)).toBeNull();

    // Sync refuses by itself too, had the saves been set aside between the look and the link.
    d.storage.setItem(ACCOUNT_SESSION_STORAGE_KEY, JSON.stringify(SESSION));
    expect(await d.sync.linkAccount(await accountCredentials(SESSION), null)).toBe("recovery-pending");
    d.storage.removeItem(ACCOUNT_SESSION_STORAGE_KEY);

    const next = d.boot(true);
    const again = await signIn({ ...d, ...next });
    expect(d.local.values).toEqual(before);
    expect(again.status().kind).toBe("existing-saves");
    expect(d.account.calls.batch).toBe(0);
  });
});

describe("the question itself", () => {
  test("the account can't be looked at (offline): not signed in, nothing changed", async () => {
    const d = await device();
    const before = new Map(d.local.values);
    d.setInfoDown(true);
    const service = await signIn(d);
    expect(service.status()).toMatchObject({ kind: "error", code: "unreachable" });
    expect(d.local.values).toEqual(before);
    expect(loadAccountSession(d.storage)).toBeNull();
    expect(d.account.calls.batch).toBe(0);
    await vi.waitFor(() => expect(d.revoked).toEqual([`Bearer ${SESSION.token}`]));
  });

  test("stays up when the page is opened again", async () => {
    const d = await device();
    const service = await signIn(d);
    service.leavePage();
    await service.open();
    expect(service.status().kind).toBe("existing-saves");
    await service.resolveExistingSaves("merge");
    expect(service.status().kind).toBe("signed-in");
  });

  test.each(["email", "app"] as const)("stays up when the page is opened again offline (%s)", async (way) => {
    const d = await device();
    const service = await signIn(d, way);
    d.net.online = false;
    await service.open();
    expect(service.status().kind).toBe("existing-saves");
    d.net.online = true;
    await service.resolveExistingSaves("replace");
    expect(deckNames(d)).toEqual([THEIRS]);
  });

  test("a second answer changes nothing", async () => {
    const d = await device();
    const service = await signIn(d);
    await Promise.all([service.resolveExistingSaves("replace"), service.resolveExistingSaves("merge")]);
    await settled(d);
    expect(deckNames(d)).toEqual([THEIRS]);
    expect(d.account.liveCount()).toBe(1);
  });

  test("Cancel while the replace runs does not interrupt it", async () => {
    const d = await device();
    const service = await signIn(d);
    const answering = service.resolveExistingSaves("replace");
    service.cancelSignIn();
    await answering;
    expect(service.status().kind).toBe("signed-in");
    expect(deckNames(d)).toEqual([THEIRS]);
    expect(d.revoked).toEqual([]);
  });

  test.each(["replace", "merge"] as const)(
    "%s answered after another tab signed in: that sign-in stands, and nothing here changes",
    async (choice) => {
      const d = await device();
      const before = new Map(d.local.values);
      const service = await signIn(d);
      const other = `mca.${ACCOUNT}.${"e".repeat(16)}.${"t".repeat(43)}`;
      d.storage.setItem(ACCOUNT_SESSION_STORAGE_KEY, JSON.stringify({ ...SESSION, token: other }));
      await service.resolveExistingSaves(choice);
      expect(loadAccountSession(d.storage)?.token).toBe(other);
      expect(d.local.values).toEqual(before);
      expect(service.status().kind).toBe("signed-in");
      await vi.waitFor(() => expect(d.revoked).toEqual([`Bearer ${SESSION.token}`]));
    },
  );

  test.each(["replace", "merge"] as const)(
    "%s answered after another tab joined with a recovery code: nothing is replaced",
    async (choice) => {
      const d = await device();
      const before = new Map(d.local.values);
      const service = await signIn(d);
      saveSyncCode(d.storage, CODE);
      await service.resolveExistingSaves(choice);
      expect(service.status()).toMatchObject({ kind: "error", code: "sync-changed" });
      expect(loadSyncCode(d.storage)).toBe(CODE);
      expect(loadAccountSession(d.storage)).toBeNull();
      expect(d.account.calls.batch).toBe(0);
      expect(d.local.values).toEqual(before);
    },
  );

  test("replace after this device's saves changed (a game in another tab): nothing is removed", async () => {
    const d = await device();
    const service = await signIn(d);
    d.local.setDeck("newer", "Made in another tab", 3000);
    const before = new Map(d.local.values);
    await service.resolveExistingSaves("replace");
    expect(service.status()).toMatchObject({ kind: "error", code: "existing-changed" });
    expect(d.local.values).toEqual(before);
    expect(loadAccountSession(d.storage)).toBeNull();
    expect(d.account.calls.batch).toBe(0);
  });

  test("replace with saves a newer version of the game wrote: undone, and says to update", async () => {
    const d = await device();
    const before = new Map(d.local.values);
    const { recordKey, data } = await sealRecord(
      await accountCredentials(SESSION),
      "db:mc-decks:decks:from-newer",
      { id: "from-newer", name: "From a newer build" },
      90,
      { writer: { app: "999.0.0", content: "pool-999.0.0" }, db: 999 },
    );
    d.account.records.set(recordKey, { version: ++d.account.cursor, deleted: false, data });
    const service = await signIn(d);
    await service.resolveExistingSaves("replace");
    expect(service.status()).toMatchObject({ kind: "error", code: "existing-needs-update" });
    expect(d.local.values).toEqual(before);
    expect(loadAccountSession(d.storage)).toBeNull();
  });

  test("replace where the browser won't keep the sign-in: undone, and says so", async () => {
    const d = await device();
    const before = new Map(d.local.values);
    const service = await signIn(d);
    const set = d.storage.setItem.bind(d.storage);
    d.storage.setItem = (key, value) => {
      if (key === ACCOUNT_SESSION_STORAGE_KEY) throw new Error("blocked");
      set(key, value);
    };
    await service.resolveExistingSaves("replace");
    expect(service.status()).toMatchObject({ kind: "error", code: "storage-blocked" });
    expect(d.local.values).toEqual(before);
    expect(loadAccountSession(d.storage)).toBeNull();
    expect(d.account.calls.batch).toBe(0);
  });

  test("an app closed at the question comes back signed out, not waiting for the spent code", async () => {
    const d = await device();
    await signIn(d, "app");
    const next = d.boot(true);
    const service = next.service("app");
    await service.open();
    expect(service.status().kind).toBe("signed-out");
  });

  test("replace keeps the game open on this device", async () => {
    const d = await device();
    d.local.open = "old-test-game";
    const service = await signIn(d);
    await service.resolveExistingSaves("replace");
    expect(d.local.gameCommands("old-test-game")).toHaveLength(12);
    expect(deckNames(d)).toEqual([THEIRS]);
  });

  test("closing the game with the question up signs nothing in at the next start", async () => {
    const d = await device({ code: true });
    await signIn(d);
    const next = d.boot(true);
    await next.sync.start();
    await next.sync.syncNow();
    expect(next.sync.hasRecoveryLink()).toBe(true);
    expect(d.account.calls.batch).toBe(0);
  });
});
