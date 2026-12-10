import { describe, expect, test, vi } from "vitest";
import { ACCOUNT_SESSION_STORAGE_KEY } from "./account-session.js";
import { FakeLocal, FakeServer, FakeState } from "../sync-fakes.js";
import { saveSyncCode, type SyncCredentials } from "../sync-credentials.js";
import { SyncService } from "../sync-service.js";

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

const creds = (): SyncCredentials => ({
  recoveryCode: "",
  spaceId: "c".repeat(32),
  token: "t",
  contentKey: {} as CryptoKey,
  recordKeyKey: {} as CryptoKey,
});

const WIRE_CODE = "BCDEFGHJKMNPQRSTUVWXYZ234";

function make(
  options: {
    code?: boolean;
    account?: boolean;
    /** The Worker answers every sync route "no such space", as it does for a revoked session. */
    revoked?: boolean;
    signOutAccount?: () => Promise<void>;
    checkAccountSession?: () => Promise<void>;
  } = {},
) {
  const storage = new MapStorage();
  if (options.code) saveSyncCode(storage, CODE);
  // A stored account session sits beside an account link, as the account service leaves it.
  if (options.account) storage.setItem(ACCOUNT_SESSION_STORAGE_KEY, "{}");
  const server = new FakeServer();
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
    local: new FakeLocal(),
    state: new FakeState(),
    engineApi: options.revoked ? { ...server.api, createSpace: gone, changes: gone, batch: gone } : server.api,
    onSaveDataChanged: () => () => {},
    ...(options.account ? { accountCredentials: async () => creds() } : {}),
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

  test("linking an account replaces a recovery-code link; unlinking turns sync off", async () => {
    const { service, storage } = make({ code: true });
    await service.start();
    expect(service.hasRecoveryLink()).toBe(true);
    await service.linkAccount(creds());
    expect(service.hasRecoveryLink()).toBe(false);
    expect(service.isOn()).toBe(true);
    expect(storage.map.size).toBe(0);
    await service.unlinkAccount();
    expect(service.isOn()).toBe(false);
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

  describe("a crash during a code-to-account switch", () => {
    const session = (pending: boolean) =>
      JSON.stringify({
        token: `mca.${"a".repeat(32)}.${"b".repeat(16)}.${"s".repeat(43)}`,
        accountId: "a".repeat(32),
        spaceId: "c".repeat(32),
        dataKey: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))),
        ...(pending ? { pendingReplace: true } : {}),
      });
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

    test("an unmarked session beside a code is not touched", async () => {
      const storage = new MapStorage();
      saveSyncCode(storage, CODE);
      storage.setItem(ACCOUNT_SESSION_STORAGE_KEY, session(false));
      const service = build(storage);
      expect(service.hasRecoveryLink()).toBe(true);
      expect(storage.getItem(ACCOUNT_SESSION_STORAGE_KEY)).not.toBeNull();
    });
  });
});
