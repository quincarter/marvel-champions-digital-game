/**
 * The deletion tombstones (`deleted` on an account and an identity, `retired` on a sync space) against storage that
 * fails part-way through installing them, and against an idle alarm that fires after a space was retired. Requests
 * authorized before the deletion (a still-valid Clerk token, a sync token) arrive in the gap and after it.
 */

import { describe, expect, it } from "vitest";
import type { AccountSession } from "./account-protocol.js";
import { AccountDirectoryLogic, AccountLogic } from "./account.js";
import { SyncSpaceLogic } from "./sync-space.js";
import { MemoryStorage } from "./test-support.js";

const SECRET = "s".repeat(40);
const ID = "ab".repeat(16);
const NEW_ID = "cd".repeat(16);
const TOKEN = "T".repeat(43);
const dev = { platform: "web" as const, name: "PC" };
const MAX_BYTES = 1_000_000;

/** Memory storage whose writes (put, delete, deleteAll, alarm changes) throw once `failAt` of them have succeeded. */
class FlakyStorage extends MemoryStorage {
  failAt = Number.POSITIVE_INFINITY;
  writes = 0;

  private step(): void {
    if (this.writes >= this.failAt) throw new Error("storage failure");
    this.writes += 1;
  }
  override put(key: string, value: unknown): Promise<void>;
  override put(entries: Record<string, unknown>): Promise<void>;
  override async put(key: string | Record<string, unknown>, value?: unknown): Promise<void> {
    this.step();
    return typeof key === "string" ? super.put(key, value) : super.put(key);
  }
  override delete(key: string): Promise<boolean>;
  override delete(keys: string[]): Promise<number>;
  override async delete(key: string | string[]): Promise<boolean | number> {
    this.step();
    return typeof key === "string" ? super.delete(key) : super.delete(key);
  }
  override async deleteAll(): Promise<void> {
    this.step();
    return super.deleteAll();
  }
  override async deleteAlarm(): Promise<void> {
    this.step();
    return super.deleteAlarm();
  }
  /** Fails after `n` more writes; `heal()` lets everything through again. */
  failAfter(n: number): void {
    this.failAt = this.writes + n;
  }
  heal(): void {
    this.failAt = Number.POSITIVE_INFINITY;
  }
}

describe("an identity's tombstone", () => {
  it("is never missing while the mapping goes, at whichever write the forget fails", async () => {
    for (let n = 0; n < 3; n += 1) {
      const storage = new FlakyStorage();
      const directory = new AccountDirectoryLogic(storage);
      expect(await directory.resolve(ID)).toBe(ID);
      storage.failAfter(n);
      const forgot = await directory.forget(ID).then(
        () => true,
        () => false,
      );
      // A sign-in with a token issued before the deletion, in the gap before the retry: no new account.
      storage.heal();
      expect(await directory.resolve(NEW_ID)).toBe(forgot || n > 0 ? "deleted" : ID);
      // The retry finishes it, and the identity stays deleted.
      await directory.forget(ID);
      expect(await directory.resolve(NEW_ID)).toBe("deleted");
      expect(storage.map.has("account")).toBe(false);
    }
  });
});

describe("an account's tombstone", () => {
  async function deletingAccount(storage: FlakyStorage) {
    const logic = new AccountLogic(storage, SECRET);
    const s = (await logic.open(ID, "clerk:u1", dev, 1000)) as AccountSession;
    await logic.open(ID, "clerk:u1", { ...dev, name: "Phone" }, 1000);
    expect(await logic.beginDelete(ID, s.sessionToken, 1000)).not.toBeNull();
    return { logic, s };
  }

  it("goes in before anything is removed, so a failed clear still refuses every old session and sign-in", async () => {
    for (let n = 1; n < 3; n += 1) {
      const storage = new FlakyStorage();
      const { logic, s } = await deletingAccount(storage);
      storage.failAfter(n);
      await expect(logic.finishDelete(ID, s.sessionToken, 1000)).rejects.toThrow("storage failure");
      storage.heal();
      expect(storage.map.has("deleted")).toBe(true);
      // Requests begun before the delete, arriving in the gap: nothing signs in, nothing authorizes the space.
      expect(await logic.open(ID, "clerk:u1", dev, 2000)).toBe("deleted");
      expect(await logic.authorizeSpace(ID, s.sessionToken, s.spaceId, 2000)).toBeNull();
      expect(await logic.list(ID, s.sessionToken, 2000)).toBeNull();
      // The alarm's retry finishes it (meta, still `deleting`, is the last row removed) and only the tombstone stays.
      if (storage.map.has("meta")) expect(await logic.completeDelete(null)).toBe(true);
      expect([...storage.map.keys()]).toEqual(["deleted"]);
      expect(await logic.open(ID, "clerk:u1", dev, 3000)).toBe("deleted");
    }
  });

  it("leaves only the tombstone when nothing fails", async () => {
    const storage = new FlakyStorage();
    const { logic, s } = await deletingAccount(storage);
    expect(await logic.finishDelete(ID, s.sessionToken, 1000)).toBe(true);
    expect([...storage.map.keys()]).toEqual(["deleted"]);
    expect(storage.alarm).toBeNull();
  });
});

describe("a sync space's retirement", () => {
  async function liveSpace(storage: FlakyStorage) {
    const space = new SyncSpaceLogic(storage);
    expect((await space.create(TOKEN, 1000, MAX_BYTES)).ok).toBe(true);
    const ops = [1, 2, 3].map((n) => ({ key: String(n).padStart(43, "k"), baseVersion: 0, data: "AAAA" }));
    expect((await space.batch(TOKEN, JSON.stringify({ ops }), 1000, MAX_BYTES)).ok).toBe(true);
    expect(storage.alarm).not.toBeNull();
    return space;
  }

  it("writes `retired` first, so a failed retirement still refuses the old token", async () => {
    for (let n = 1; n < 3; n += 1) {
      const storage = new FlakyStorage();
      const space = await liveSpace(storage);
      storage.failAfter(n);
      await expect(space.retire(TOKEN, 2000)).rejects.toThrow("storage failure");
      storage.heal();
      expect(storage.map.has("retired")).toBe(true);
      expect((await space.info(TOKEN, 2000, MAX_BYTES)).ok).toBe(false);
      expect((await space.create(TOKEN, 2000, MAX_BYTES)).ok).toBe(false);
      expect((await space.retire(TOKEN, 2000)).ok).toBe(true);
      expect([...storage.map.keys()]).toEqual(["retired"]);
      expect(storage.alarm).toBeNull();
    }
  });

  it("keeps `retired` when an idle alarm already on its way fires afterwards", async () => {
    const storage = new FlakyStorage();
    const space = await liveSpace(storage);
    expect((await space.retire(TOKEN, 2000)).ok).toBe(true);
    expect(storage.alarm).toBeNull();
    await space.expire();
    expect([...storage.map.keys()]).toEqual(["retired"]);
    // A create authorized before the deletion, arriving after the stale alarm: still refused.
    expect((await space.create(TOKEN, 3000, MAX_BYTES)).ok).toBe(false);
    expect(storage.map.has("meta")).toBe(false);
  });

  it("finishes a failed retirement when the alarm fires, still keeping `retired`", async () => {
    const storage = new FlakyStorage();
    const space = await liveSpace(storage);
    storage.failAfter(1);
    await expect(space.retire(TOKEN, 2000)).rejects.toThrow("storage failure");
    storage.heal();
    await space.expire();
    expect([...storage.map.keys()]).toEqual(["retired"]);
    expect(storage.alarm).toBeNull();
    expect((await space.create(TOKEN, 3000, MAX_BYTES)).ok).toBe(false);
  });
});
