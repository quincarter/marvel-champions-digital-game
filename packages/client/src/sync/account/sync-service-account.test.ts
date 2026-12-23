import { describe, expect, test, vi } from "vitest";
import {
  ACCOUNT_SESSION_STORAGE_KEY,
  accountCredentials,
  loadAccountSession,
  storedAccountCredentials,
} from "./account-session.js";
import { LAST_SPACE_STORAGE_KEY } from "../last-space.js";
import { FakeLocal, FakeServer, FakeState } from "../sync-fakes.js";
import { loadSyncCode, saveSyncCode, type SyncCredentials } from "../sync-credentials.js";
import type { SyncEngineApi } from "../sync-engine.js";
import { SyncService, type LinkLocks } from "../sync-service.js";
import { AccountService, type AccountSyncLink } from "./account-service.js";
import type { ClerkPort } from "./clerk-port.js";

const CODE = "ABCDEFGHJKMNPQRSTUVWXYZ23";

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

const TOKEN = `mca.${"a".repeat(32)}.${"b".repeat(16)}.${"s".repeat(43)}`;

/**
 * A stored session as the account service leaves it (`account-session.ts`), for `token` and `spaceId`; `pending` marks
 * it as replacing `replacesCode` (the code the player agreed to replace).
 */
const sessionJson = (token = TOKEN, spaceId = "c".repeat(32), pending = false, replacesCode = CODE) =>
  JSON.stringify({
    token,
    accountId: "a".repeat(32),
    spaceId,
    dataKey: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))),
    ...(pending ? { pendingReplace: true, replacesCode } : {}),
  });

const creds = (): SyncCredentials => ({
  recoveryCode: "",
  spaceId: "c".repeat(32),
  token: TOKEN,
  contentKey: {} as CryptoKey,
  recordKeyKey: {} as CryptoKey,
});

const WIRE_CODE = "BCDEFGHJKMNPQRSTUVWXYZ234";
const OTHER_TOKEN = `mca.${"a".repeat(32)}.${"e".repeat(16)}.${"t".repeat(43)}`;

/** One origin's Web Locks, shared by the tabs given it: one holder at a time, the rest queued in order. */
class FakeLocks implements LinkLocks {
  #held = false;
  readonly #waiting: (() => void)[] = [];
  request<T>(
    _name: string,
    options: { ifAvailable?: boolean; signal?: AbortSignal },
    callback: (granted: boolean) => Promise<T>,
  ): Promise<T> {
    if (!this.#held) return this.#run(callback);
    if (options.ifAvailable) return callback(false);
    return new Promise<T>((resolve, reject) => {
      const go = () => this.#run(callback).then(resolve, reject);
      this.#waiting.push(go);
      options.signal?.addEventListener("abort", () => {
        const at = this.#waiting.indexOf(go);
        if (at < 0) return;
        this.#waiting.splice(at, 1);
        reject(new Error("AbortError"));
      });
    });
  }
  #run<T>(callback: (granted: boolean) => Promise<T>): Promise<T> {
    this.#held = true;
    return callback(true).finally(() => {
      const next = this.#waiting.shift();
      if (next) next();
      else this.#held = false;
    });
  }
}

/**
 * A real account service over `storage` and `sync`, as `account-wiring.ts` builds one, with a Clerk that signs in at
 * once and a Worker that makes `TOKEN`'s session. `fetch` records every request.
 */
function accountOver(storage: MapStorage, sync: AccountSyncLink) {
  const port: ClerkPort = {
    session: { getToken: async () => "clerk-jwt" },
    startOAuth: async () => "https://provider.test/sign-in",
    finishRedirect: async () => undefined,
    emailStart: async () => undefined,
    emailVerify: async () => undefined,
    signOut: async () => undefined,
  };
  const device = "b".repeat(16);
  const session = JSON.parse(sessionJson()) as { token: string; accountId: string; spaceId: string; dataKey: string };
  const fetch = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const path = String(input).replace("https://sync.test", "");
    const method = init.method ?? "GET";
    if (path === "/auth/session" && method === "POST") {
      const wire = { id: device, name: "Test", platform: "web", createdAt: 1, lastSeen: 2 };
      return new Response(
        JSON.stringify({
          sessionToken: session.token,
          accountId: session.accountId,
          spaceId: session.spaceId,
          dataKey: session.dataKey,
          devices: [wire],
          currentDeviceId: device,
        }),
        { status: 201 },
      );
    }
    if (path === "/auth/session" && method === "DELETE") return new Response(null, { status: 204 });
    return new Response(JSON.stringify({ reason: "not-found", error: "no" }), { status: 404 });
  });
  const account = new AccountService({
    storage,
    sync,
    baseUrl: () => "https://sync.test",
    fetch: fetch as unknown as typeof globalThis.fetch,
    publishableKey: "pk_test",
    loadClerk: async () => port,
    isOnline: () => true,
    device: () => ({ platform: "web", name: "Test" }),
    currentUrl: () => "https://game.test/account",
    replaceUrl: () => undefined,
    goTo: () => undefined,
  });
  const revoked = () =>
    fetch.mock.calls
      .filter(([, init]) => (init as RequestInit | undefined)?.method === "DELETE")
      .map(([, init]) => new Headers((init as RequestInit).headers).get("authorization"));
  return { account, fetch, revoked };
}

/** Signs in by email; with a recovery code linked, answers "Use my account" unless `answer` is false. */
async function signIn(account: AccountService, answer = true) {
  await account.open();
  await account.emailStart("me@example.com");
  await account.emailVerify("123456");
  if (answer && account.status().kind === "recovery-link") await account.resolveRecoveryLink(true);
}

function make(
  options: {
    code?: boolean;
    account?: boolean;
    /** The Worker answers every sync route "no such space", as it does for a revoked session. */
    revoked?: boolean;
    signOutAccount?: (token: string) => Promise<void>;
    checkAccountSession?: () => Promise<void>;
    /** The cloud, saves and sync state of an earlier `make`: the app opened again. */
    server?: FakeServer;
    local?: FakeLocal;
    state?: FakeState;
    /** Credentials that really seal records, where a test syncs some. */
    keys?: SyncCredentials;
  } = {},
) {
  const storage = new MapStorage();
  if (options.code) saveSyncCode(storage, CODE);
  // A stored account session sits beside an account link, as the account service leaves it.
  if (options.account) storage.setItem(ACCOUNT_SESSION_STORAGE_KEY, sessionJson());
  const server = options.server ?? new FakeServer();
  const gone = async () => ({ ok: false as const, failure: { kind: "not-found" as const } });
  const info = { cursor: 0, bytes: 0, maxBytes: 1, records: 0, createdAt: 1, epoch: 1 };
  const service = new SyncService({
    api: {
      createSpace: async () => ({ ok: true as const, created: true, info }),
      spaceInfo: async () => ({ ok: true as const, info }),
      deleteSpace: async () => ({ ok: true as const }),
    },
    derive: async (code) => ({ ...creds(), recoveryCode: code }),
    ...(options.signOutAccount ? { signOutAccount: options.signOutAccount } : {}),
    ...(options.checkAccountSession ? { checkAccountSession: options.checkAccountSession } : {}),
    storage,
    local: options.local ?? new FakeLocal(),
    state: options.state ?? new FakeState(),
    engineApi: options.revoked ? { ...server.api, createSpace: gone, changes: gone, batch: gone } : server.api,
    onSaveDataChanged: () => () => {},
    ...(options.account
      ? { accountCredentials: async () => (loadAccountSession(storage) ? (options.keys ?? creds()) : null) }
      : {}),
  });
  return { service, storage, server };
}

describe("SyncService account link", () => {
  test("a stored account link is on after start, with no recovery code", async () => {
    const { service } = make({ account: true });
    expect(service.isOn()).toBe(false);
    await service.start();
    expect(service.isOn()).toBe(true);
    expect(service.hasRecoveryLink()).toBe(false);
    expect(service.recoveryCode()).toBeNull();
  });

  test("a sign-in's first sync runs at once, though its stored session was taken up before the link", async () => {
    const { service, storage } = make({ account: true });
    storage.removeItem(ACCOUNT_SESSION_STORAGE_KEY);
    await service.start();
    expect(service.status.get().state).toBe("off");
    // The account service stores the session, then links it: the link change finds it stored and engages it itself.
    storage.setItem(ACCOUNT_SESSION_STORAGE_KEY, sessionJson(TOKEN));
    expect(await service.linkAccount(creds(), null)).toBe("linked");
    await vi.waitFor(() => expect(service.status.get().state).toBe("synced"));
  });

  /** Signed in and synced with one deck, then the app closed mid sign-out: the session is gone, the state is not. */
  async function halfSignedOut() {
    const keys = await accountCredentials(JSON.parse(sessionJson()));
    const local = new FakeLocal();
    const state = new FakeState();
    local.values.set("db:mc-decks:decks:mine", { id: "mine", updatedAt: 1 });
    const first = make({ account: true, local, state, keys });
    await first.service.start();
    await vi.waitFor(() => expect(first.service.status.get().state).toBe("synced"));
    expect(first.server.records.size).toBeGreaterThan(0);
    expect(state.map.size).toBeGreaterThan(0);
    first.storage.removeItem(ACCOUNT_SESSION_STORAGE_KEY);
    return { local, state, server: first.server, keys };
  }
  const live = (server: FakeServer) => [...server.records.values()].filter((record) => !record.deleted).length;

  test("signing in again after a sign-out the app never finished deletes nothing from the account", async () => {
    const { local, state, server, keys } = await halfSignedOut();
    const before = live(server);
    // The state survives the next start too, whose own clear fails.
    const again = make({ account: true, local, state, server, keys });
    again.storage.removeItem(ACCOUNT_SESSION_STORAGE_KEY);
    const clear = vi.spyOn(state, "clear").mockRejectedValueOnce(new Error("blocked"));
    await again.service.start();
    clear.mockRestore();
    expect(state.map.size).toBeGreaterThan(0);
    local.values.delete("db:mc-decks:decks:mine");
    again.storage.setItem(ACCOUNT_SESSION_STORAGE_KEY, sessionJson(TOKEN));
    expect(await again.service.linkAccount(keys, null)).toBe("linked");
    await vi.waitFor(() => expect(again.service.status.get().state).toBe("synced"));
    expect(live(server)).toBe(before);
    expect(local.values.has("db:mc-decks:decks:mine")).toBe(true);
  });

  test("a start with no link clears the sync state an unfinished sign-out left", async () => {
    const { local, state, server, keys } = await halfSignedOut();
    const { service, storage } = make({ account: true, local, state, server, keys });
    storage.removeItem(ACCOUNT_SESSION_STORAGE_KEY);
    await service.start();
    expect(state.map.size).toBe(0);
  });

  test("linking an account replaces a recovery-code link; unlinking turns sync off", async () => {
    const { service, storage } = make({ code: true });
    await service.start();
    expect(service.hasRecoveryLink()).toBe(true);
    // The account service stores the session, marked, before it links.
    storage.setItem(ACCOUNT_SESSION_STORAGE_KEY, sessionJson(TOKEN, "c".repeat(32), true));
    await service.linkAccount(creds());
    expect(service.hasRecoveryLink()).toBe(false);
    expect(service.isOn()).toBe(true);
    expect(loadSyncCode(storage)).toBeNull();
    expect(loadAccountSession(storage)?.pendingReplace).toBeUndefined();
    await service.unlinkAccount(TOKEN);
    expect(service.isOn()).toBe(false);
    // All that stays is which space this device last synced with (`last-space.ts`), which holds nothing secret.
    expect([...storage.map.keys()]).toEqual([LAST_SPACE_STORAGE_KEY]);
  });

  test("linking a newer sign-in over an account link keeps the session just stored; only unlinking clears it", async () => {
    const { service, storage } = make();
    await service.start();
    storage.setItem(ACCOUNT_SESSION_STORAGE_KEY, sessionJson(TOKEN));
    await service.linkAccount(creds());
    // The account service stores a sign-in's session before it links it: ending the old link must not clear it (the
    // Title's profile button read "signed out" once the stored session was gone, though the page showed signed in).
    storage.setItem(ACCOUNT_SESSION_STORAGE_KEY, sessionJson(OTHER_TOKEN));
    await service.linkAccount({ ...creds(), token: OTHER_TOKEN });
    expect(service.hasAccountLink()).toBe(true);
    expect(loadAccountSession(storage)?.token).toBe(OTHER_TOKEN);
    await service.unlinkAccount(OTHER_TOKEN);
    expect(service.isOn()).toBe(false);
    expect(loadAccountSession(storage)).toBeNull();
  });

  test("a session no longer stored (a newer sign-in's, or cleared) is not linked", async () => {
    const { service, storage } = make({ code: true });
    await service.start();
    storage.setItem(ACCOUNT_SESSION_STORAGE_KEY, sessionJson(OTHER_TOKEN));
    await service.linkAccount(creds());
    expect(service.hasAccountLink()).toBe(false);
    expect(service.recoveryCode()).toBe(CODE);
  });

  test("a cancelled sign-in's unlink puts back the recovery code it replaced", async () => {
    const { service, storage } = make({ code: true });
    await service.start();
    storage.setItem(ACCOUNT_SESSION_STORAGE_KEY, sessionJson(TOKEN, "c".repeat(32), true));
    await service.linkAccount(creds());
    expect(loadSyncCode(storage)).toBeNull();
    // Cancelled: the account service clears its own session, then unlinks naming the code it replaced.
    storage.removeItem(ACCOUNT_SESSION_STORAGE_KEY);
    await service.unlinkAccount(TOKEN, CODE);
    expect(service.hasAccountLink()).toBe(false);
    expect(service.recoveryCode()).toBe(CODE);
    expect(loadSyncCode(storage)).toBe(CODE);
  });

  test("a cancelled sign-in leaves a link stored since alone", async () => {
    const { service, storage } = make({ code: true });
    await service.start();
    storage.setItem(ACCOUNT_SESSION_STORAGE_KEY, sessionJson(TOKEN, "c".repeat(32), true));
    await service.linkAccount(creds());
    // A newer sign-in stored its own session before the cancelled one's unlink ran.
    storage.setItem(ACCOUNT_SESSION_STORAGE_KEY, sessionJson(OTHER_TOKEN));
    await service.unlinkAccount(TOKEN, CODE);
    expect(loadSyncCode(storage)).toBeNull();
    expect(service.hasRecoveryLink()).toBe(false);
    expect(loadAccountSession(storage)?.token).toBe(OTHER_TOKEN);
  });

  test("a recovery code alone still boots as before", async () => {
    const { service } = make({ code: true, account: true });
    await service.start();
    expect(service.hasRecoveryLink()).toBe(true);
  });

  test("unlinking an account link signs the device out of the account and clears the stored session", async () => {
    const signOutAccount = vi.fn(async () => undefined);
    const { service, storage } = make({ account: true, signOutAccount });
    await service.start();
    expect(service.hasAccountLink()).toBe(true);
    await service.unlink();
    expect(signOutAccount).toHaveBeenCalledTimes(1);
    expect(service.isOn()).toBe(false);
    expect(service.hasAccountLink()).toBe(false);
    expect(storage.map.has(ACCOUNT_SESSION_STORAGE_KEY)).toBe(false);
  });

  test("unlinking still ends the link when the sign-out hook fails or is missing", async () => {
    const failing = make({
      account: true,
      signOutAccount: async () => {
        throw new Error("offline");
      },
    });
    await failing.service.start();
    await failing.service.unlink();
    expect(failing.service.isOn()).toBe(false);
    expect(failing.storage.map.has(ACCOUNT_SESSION_STORAGE_KEY)).toBe(false);
    const bare = make({ account: true });
    await bare.service.start();
    await bare.service.unlink();
    expect(bare.storage.map.has(ACCOUNT_SESSION_STORAGE_KEY)).toBe(false);
  });

  test("a recovery-code link never calls the account sign-out", async () => {
    const signOutAccount = vi.fn(async () => undefined);
    const { service } = make({ code: true, signOutAccount });
    await service.start();
    await service.unlink();
    expect(signOutAccount).not.toHaveBeenCalled();
  });

  test("joining a space with a code while account-linked signs out of the account first", async () => {
    const signOutAccount = vi.fn(async () => undefined);
    const { service, storage } = make({ account: true, signOutAccount });
    await service.start();
    const joined = await service.join(WIRE_CODE);
    expect(joined.ok).toBe(true);
    expect(signOutAccount).toHaveBeenCalledTimes(1);
    expect(service.hasAccountLink()).toBe(false);
    expect(service.hasRecoveryLink()).toBe(true);
    expect(storage.map.has(ACCOUNT_SESSION_STORAGE_KEY)).toBe(false);
  });

  test("a wrong code leaves the account link alone", async () => {
    const signOutAccount = vi.fn(async () => undefined);
    const { service } = make({ account: true, signOutAccount });
    await service.start();
    expect((await service.join("nope")).ok).toBe(false);
    expect(signOutAccount).not.toHaveBeenCalled();
    expect(service.hasAccountLink()).toBe(true);
  });

  test("an account-linked run that finds no space asks the account routes whether the session stands", async () => {
    const checkAccountSession = vi.fn(async () => undefined);
    const { service } = make({ account: true, revoked: true, checkAccountSession });
    await service.start();
    await service.syncNow();
    await Promise.resolve();
    expect(checkAccountSession).toHaveBeenCalledTimes(1);
  });

  test("a recovery-code link that finds no space never asks the account routes", async () => {
    const checkAccountSession = vi.fn(async () => undefined);
    const { service } = make({ code: true, revoked: true, checkAccountSession });
    await service.start();
    await service.syncNow();
    await Promise.resolve();
    expect(checkAccountSession).not.toHaveBeenCalled();
  });

  test("a revoked session, once the check signs the device out, leaves sync off with no error", async () => {
    let service!: SyncService;
    const check = async () => {
      await service.unlinkAccount();
    };
    const made = make({ account: true, revoked: true, checkAccountSession: check });
    service = made.service;
    await service.start();
    await service.syncNow();
    await vi.waitFor(() => expect(service.isOn()).toBe(false));
    await vi.waitFor(() => expect(service.status.get().state).toBe("off"));
    expect(made.storage.map.has(ACCOUNT_SESSION_STORAGE_KEY)).toBe(false);
  });

  test("unlinking from the Sync screen revokes the session through an account service built only then", async () => {
    let built: ReturnType<typeof accountOver> | null = null;
    let service!: SyncService;
    let storage!: MapStorage;
    // As `sync-wiring.ts`: the account service is built lazily, from storage, the first time the hook runs.
    const signOutAccount = async (token: string) => {
      built ??= accountOver(storage, service);
      await built.account.signOut(true, token);
    };
    const made = make({ account: true, signOutAccount });
    service = made.service;
    storage = made.storage;
    await service.start();
    expect(await service.unlink()).toBe(true);
    await vi.waitFor(() => expect(built?.revoked()).toEqual([`Bearer ${TOKEN}`]));
    expect(storage.map.has(ACCOUNT_SESSION_STORAGE_KEY)).toBe(false);
    expect(service.isOn()).toBe(false);
  });

  test("a sign-in the tabs' lock refused keeps the recovery code, and no session is left beside it", async () => {
    const storage = new MapStorage();
    saveSyncCode(storage, CODE);
    let refuse = false;
    const locks: LinkLocks = {
      request: (_name, _options, callback) => (refuse ? Promise.reject(new Error("no locks")) : callback(true)),
    };
    const service = new SyncService({
      api: {
        createSpace: async () => ({ ok: false as const, failure: { kind: "unavailable" as const } }),
        spaceInfo: async () => ({ ok: false as const, failure: { kind: "unavailable" as const } }),
        deleteSpace: async () => ({ ok: true as const }),
      },
      derive: async (code) => ({ ...creds(), recoveryCode: code }),
      storage,
      locks,
      local: new FakeLocal(),
      state: new FakeState(),
      engineApi: new FakeServer().api,
      onSaveDataChanged: () => () => {},
      accountCredentials: () => storedAccountCredentials(storage),
    });
    await service.start();
    const { account, revoked } = accountOver(storage, service);
    await signIn(account, false);
    expect(account.status().kind).toBe("recovery-link");
    refuse = true;
    await account.resolveRecoveryLink(true);
    expect(account.status().kind).toBe("error");
    expect(loadSyncCode(storage)).toBe(CODE);
    expect(loadAccountSession(storage)).toBeNull();
    expect(service.hasAccountLink()).toBe(false);
    expect(revoked()).toEqual([`Bearer ${TOKEN}`]);
  });

  test("a browser with no Web Locks links no account, and says why", async () => {
    const storage = new MapStorage();
    storage.setItem(ACCOUNT_SESSION_STORAGE_KEY, sessionJson());
    const service = new SyncService({
      derive: async (code) => ({ ...creds(), recoveryCode: code }),
      storage,
      local: new FakeLocal(),
      state: new FakeState(),
      engineApi: new FakeServer().api,
      onSaveDataChanged: () => () => {},
      locks: null,
    });
    expect(await service.linkAccount(creds(), null)).toBe("no-locks");
    expect(service.hasAccountLink()).toBe(false);
  });

  test("a replaced code that can't be stored again is kept and shown, never dropped", async () => {
    const { service, storage } = make({ code: true });
    await service.start();
    storage.setItem(ACCOUNT_SESSION_STORAGE_KEY, sessionJson(TOKEN, "c".repeat(32), true));
    await service.linkAccount(creds(), CODE);
    storage.removeItem(ACCOUNT_SESSION_STORAGE_KEY);
    const setItem = storage.setItem.bind(storage);
    storage.setItem = (key, value) => {
      if (key === "mcsync.code") throw new Error("quota");
      setItem(key, value);
    };
    await service.unlinkAccount(TOKEN, CODE);
    expect(loadSyncCode(storage)).toBeNull();
    expect(service.unrestoredRecoveryCode()).toBe(CODE);
    expect(service.status.get()).toMatchObject({ state: "error", unrestoredCode: CODE });
    // A later status (a run, going offline) keeps it on show.
    service.status.set({ state: "off", lastSyncedAt: null });
    expect(service.status.get().unrestoredCode).toBe(CODE);
    // Until a setup links a code the player has in hand.
    storage.setItem = setItem;
    expect((await service.setUp()).ok).toBe(true);
    expect(service.unrestoredRecoveryCode()).toBeNull();
    expect(service.status.get().unrestoredCode).toBeUndefined();
  });

  describe("a crash during a code-to-account switch", () => {
    const session = (pending: boolean) => sessionJson(TOKEN, "c".repeat(32), pending);
    const build = (storage: MapStorage) =>
      new SyncService({
        api: {
          createSpace: async () => ({ ok: false as const, failure: { kind: "unavailable" as const } }),
          spaceInfo: async () => ({ ok: false as const, failure: { kind: "unavailable" as const } }),
          deleteSpace: async () => ({ ok: true as const }),
        },
        derive: async (code) => ({ ...creds(), recoveryCode: code }),
        storage,
        local: new FakeLocal(),
        state: new FakeState(),
        engineApi: new FakeServer().api,
        onSaveDataChanged: () => () => {},
        accountCredentials: async () => creds(),
      });

    test("a session stored before the code was dropped finishes the switch at the next start", async () => {
      const storage = new MapStorage();
      saveSyncCode(storage, CODE);
      storage.setItem(ACCOUNT_SESSION_STORAGE_KEY, session(true));
      const service = build(storage);
      await service.start();
      expect(service.hasRecoveryLink()).toBe(false);
      expect(service.hasAccountLink()).toBe(true);
      expect(storage.getItem("mcsync.code")).toBeNull();
      expect(JSON.parse(storage.getItem(ACCOUNT_SESSION_STORAGE_KEY) ?? "{}").pendingReplace).toBeUndefined();
    });

    test("a crash after the code was dropped only needs the mark cleared", async () => {
      const storage = new MapStorage();
      storage.setItem(ACCOUNT_SESSION_STORAGE_KEY, session(true));
      const service = build(storage);
      await service.start();
      expect(service.hasAccountLink()).toBe(true);
      expect(JSON.parse(storage.getItem(ACCOUNT_SESSION_STORAGE_KEY) ?? "{}").pendingReplace).toBeUndefined();
    });

    test("a switch whose agreed code was replaced since keeps the newer code and drops the session", async () => {
      // Tab A stored its session marked for CODE; tab B joined WIRE_CODE meanwhile; A closed before linking.
      const storage = new MapStorage();
      saveSyncCode(storage, WIRE_CODE);
      storage.setItem(ACCOUNT_SESSION_STORAGE_KEY, sessionJson(TOKEN, "c".repeat(32), true, CODE));
      const revoked: string[] = [];
      const service = new SyncService({
        api: {
          createSpace: async () => ({ ok: false as const, failure: { kind: "unavailable" as const } }),
          spaceInfo: async () => ({ ok: false as const, failure: { kind: "unavailable" as const } }),
          deleteSpace: async () => ({ ok: true as const }),
        },
        derive: async (code) => ({ ...creds(), recoveryCode: code }),
        storage,
        local: new FakeLocal(),
        state: new FakeState(),
        engineApi: new FakeServer().api,
        onSaveDataChanged: () => () => {},
        accountCredentials: async () => creds(),
        signOutAccount: async (token) => {
          revoked.push(token);
        },
      });
      await service.start();
      expect(loadSyncCode(storage)).toBe(WIRE_CODE);
      expect(service.recoveryCode()).toBe(WIRE_CODE);
      expect(service.hasAccountLink()).toBe(false);
      expect(storage.getItem(ACCOUNT_SESSION_STORAGE_KEY)).toBeNull();
      expect(revoked).toEqual([TOKEN]);
    });

    test("a marked session naming no code is not finished over a stored code", async () => {
      const storage = new MapStorage();
      saveSyncCode(storage, CODE);
      const { replacesCode: _code, ...unnamed } = JSON.parse(session(true)) as Record<string, unknown>;
      storage.setItem(ACCOUNT_SESSION_STORAGE_KEY, JSON.stringify(unnamed));
      const service = build(storage);
      await service.start();
      expect(loadSyncCode(storage)).toBe(CODE);
      expect(storage.getItem(ACCOUNT_SESSION_STORAGE_KEY)).toBeNull();
    });

    test("an unmarked session beside a code is not touched", async () => {
      const storage = new MapStorage();
      saveSyncCode(storage, CODE);
      storage.setItem(ACCOUNT_SESSION_STORAGE_KEY, session(false));
      const service = build(storage);
      expect(service.hasRecoveryLink()).toBe(true);
      expect(storage.getItem(ACCOUNT_SESSION_STORAGE_KEY)).not.toBeNull();
    });
  });

  describe("tabs share the link under one lock (PR #1423 review)", () => {
    const ACCOUNT_SPACE = "c".repeat(32);

    /** Two tabs already running over one storage, one set of saves and sync state, and one lock. */
    async function twoTabs(link: "code" | "account") {
      const storage = new MapStorage();
      const local = new FakeLocal();
      const state = new FakeState();
      const locks = new FakeLocks();
      const servers: Record<string, FakeServer> = { [CODE]: new FakeServer(), [WIRE_CODE]: new FakeServer() };
      const account = new FakeServer();
      servers[WIRE_CODE]!.exists = true;
      const pick = (c: SyncCredentials) => (c.recoveryCode === "" ? account : servers[c.recoveryCode]!);
      const engineApi: SyncEngineApi = {
        createSpace: (c) => pick(c).api.createSpace(c),
        changes: (c, since) => pick(c).api.changes(c, since),
        batch: (c, ops) => pick(c).api.batch(c, ops),
      };
      const info = { cursor: 0, bytes: 0, maxBytes: 1, records: 0, createdAt: 1, epoch: 1000 };
      if (link === "code") saveSyncCode(storage, CODE);
      else storage.setItem(ACCOUNT_SESSION_STORAGE_KEY, sessionJson());
      local.setDeck("a", "Deck A", 5);
      const tab = () =>
        new SyncService({
          api: {
            createSpace: async () => ({ ok: true as const, created: true, info }),
            spaceInfo: async () => ({ ok: true as const, info }),
            deleteSpace: async () => ({ ok: true as const }),
          },
          storage,
          local,
          state,
          locks,
          engineApi,
          onSaveDataChanged: () => () => {},
          accountCredentials: () => storedAccountCredentials(storage),
        });
      const a = tab();
      const b = tab();
      await a.start();
      await b.start();
      await a.syncNow();
      await b.syncNow();
      const session = loadAccountSession(storage);
      const accountCreds = await accountCredentials(session ?? JSON.parse(sessionJson()));
      return { a, b, storage, local, servers, account, accountCreds };
    }

    test("A signs in: B's next run syncs the account's space and never writes the old one", async () => {
      const t = await twoTabs("code");
      const old = t.servers[CODE]!;
      expect(old.liveCount()).toBe(1);
      const oldBatches = old.calls.batch;
      // A's sign-in: the session stored, marked, then the link.
      t.storage.setItem(ACCOUNT_SESSION_STORAGE_KEY, sessionJson(TOKEN, ACCOUNT_SPACE, true));
      await t.a.linkAccount(t.accountCreds);
      t.local.setDeck("b", "Deck B", 6);
      const run = await t.b.syncNow();
      expect(run?.ok).toBe(true);
      expect(t.b.hasAccountLink()).toBe(true);
      expect(t.b.hasRecoveryLink()).toBe(false);
      expect(old.calls.batch).toBe(oldBatches);
      expect(old.liveCount()).toBe(1);
      expect(t.account.liveCount()).toBe(2);
    });

    test("A signs out: B stops syncing the account's space", async () => {
      const t = await twoTabs("account");
      expect(t.b.hasAccountLink()).toBe(true);
      const batches = t.account.calls.batch;
      // A's sign-out: the account service clears the session, then unlinks.
      t.storage.removeItem(ACCOUNT_SESSION_STORAGE_KEY);
      await t.a.unlinkAccount(TOKEN);
      t.local.setDeck("b", "Deck B", 6);
      expect(await t.b.syncNow()).toBeNull();
      expect(t.b.isOn()).toBe(false);
      expect(t.account.calls.batch).toBe(batches);
    });

    test("A switches back to a recovery code: B syncs that space, never the account's again", async () => {
      const t = await twoTabs("account");
      const batches = t.account.calls.batch;
      expect((await t.a.join(WIRE_CODE)).ok).toBe(true);
      expect(loadAccountSession(t.storage)).toBeNull();
      t.local.setDeck("b", "Deck B", 6);
      const run = await t.b.syncNow();
      expect(run?.ok).toBe(true);
      expect(t.b.recoveryCode()).toBe(WIRE_CODE);
      expect(t.b.hasAccountLink()).toBe(false);
      expect(t.account.calls.batch).toBe(batches);
      expect(t.servers[WIRE_CODE]!.liveCount()).toBe(2);
    });

    test("B joins another code as A's sign-in links: the account is not linked over it", async () => {
      const t = await twoTabs("code");
      // A's account service over A's sync: B joins, and A's player cancels, while the link is out.
      const sync: AccountSyncLink = {
        hasRecoveryLink: () => t.a.hasRecoveryLink(),
        recoveryCode: () => t.a.recoveryCode(),
        accountJoinPreview: (c) => t.a.accountJoinPreview(c),
        replaceWithAccount: (...args) => t.a.replaceWithAccount(...args),
        linkAccount: async (c, expected) => {
          expect((await t.b.join(WIRE_CODE)).ok).toBe(true);
          account.cancelSignIn();
          return t.a.linkAccount(c, expected);
        },
        unlinkAccount: (token, restore) => t.a.unlinkAccount(token, restore),
      };
      const { account, revoked } = accountOver(t.storage, sync);
      await signIn(account, false);
      expect(account.status().kind).toBe("recovery-link");
      await account.resolveRecoveryLink(true);
      expect(loadSyncCode(t.storage)).toBe(WIRE_CODE);
      expect(loadAccountSession(t.storage)).toBeNull();
      expect(t.a.hasAccountLink()).toBe(false);
      expect(account.status()).toEqual({ kind: "signed-out" });
      expect(revoked()).toEqual([`Bearer ${TOKEN}`]);
      // The cancel's unlink did not put the code the player agreed to replace back over the one B joined.
      await t.a.syncNow();
      expect(t.a.recoveryCode()).toBe(WIRE_CODE);
      expect(loadSyncCode(t.storage)).toBe(WIRE_CODE);
    });
  });
});
