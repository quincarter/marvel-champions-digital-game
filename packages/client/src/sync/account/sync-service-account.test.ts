import { describe, expect, test } from "vitest";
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

function make(options: { code?: boolean; account?: boolean } = {}) {
  const storage = new MapStorage();
  if (options.code) saveSyncCode(storage, CODE);
  const server = new FakeServer();
  const service = new SyncService({
    storage,
    local: new FakeLocal(),
    state: new FakeState(),
    engineApi: server.api,
    onSaveDataChanged: () => () => {},
    ...(options.account ? { accountCredentials: async () => creds() } : {}),
  });
  return { service, storage };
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
});
