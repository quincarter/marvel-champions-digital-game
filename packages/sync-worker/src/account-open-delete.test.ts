/**
 * A sign-in that is part-way through when the account's deletion begins (PR #1427 review): `open` hashes the new
 * session's token, and `beginDelete` can mark the account `deleting` during that await. The sign-in must then write
 * no session and sign no device out, least of all the one deleting the account.
 */
import { describe, expect, it, vi } from "vitest";
import { MAX_DEVICES_PER_ACCOUNT, type AccountSession, type DeviceList } from "./account-protocol.js";
import { AccountLogic, DELETE_RETRY_MS } from "./account.js";
import { MemoryStorage } from "./test-support.js";

/** While set, the next `hashProof` call waits for this before it answers. */
const pause: { next: Promise<void> | null; reached: (() => void) | null } = { next: null, reached: null };

vi.mock("./room.js", async (original) => {
  const room = await original<typeof import("./room.js")>();
  return {
    ...room,
    hashProof: async (proof: string) => {
      const hash = await room.hashProof(proof);
      const wait = pause.next;
      if (wait) {
        pause.next = null;
        pause.reached?.();
        await wait;
      }
      return hash;
    },
  };
});

/** Pauses the next `hashProof`; `reached` resolves once it is paused, `release` lets it answer. */
function pauseNextHash() {
  let release!: () => void;
  pause.next = new Promise<void>((resolve) => (release = resolve));
  const reached = new Promise<void>((resolve) => (pause.reached = resolve));
  return { reached, release };
}

const SECRET = "s".repeat(40);
const ID = "cd".repeat(16);
const dev = (name: string) => ({ platform: "web" as const, name });

async function accountWith(devices: number) {
  const storage = new MemoryStorage();
  const logic = new AccountLogic(storage, SECRET);
  // Device i was last seen at 1000 + i: the first one is the oldest-seen, the one a full account signs out first.
  const sessions: AccountSession[] = [];
  for (let i = 0; i < devices; i++)
    sessions.push((await logic.open(ID, "clerk:u1", dev(`D${i}`), 1000 + i)) as AccountSession);
  return { storage, logic, sessions };
}

describe("a sign-in that overlaps the start of a deletion", () => {
  it("writes no session and signs no device out when the deletion begins during its hash", async () => {
    const { logic, sessions } = await accountWith(MAX_DEVICES_PER_ACCOUNT);
    // The deleting device is the oldest-seen one: the device a full account's next sign-in would evict.
    const deleter = sessions[0]!;
    const before = ((await logic.list(ID, deleter.sessionToken, 2000)) as DeviceList).devices.map((d) => d.id);
    expect(before).toHaveLength(MAX_DEVICES_PER_ACCOUNT);

    const gate = pauseNextHash();
    const signIn = logic.open(ID, "clerk:u2", dev("New phone"), 2000);
    await gate.reached;
    const plan = await logic.beginDelete(ID, deleter.sessionToken, 2000);
    expect(plan).not.toBeNull();
    gate.release();

    expect(await signIn).toBe("deleting");
    // Every device is still there, the deleting one included, and the sign-in linked no identity the plan missed.
    expect((await logic.peek())!.identities).toEqual(["clerk:u1"]);
    expect(plan!.identities).toEqual(["clerk:u1"]);
    expect(await logic.list(ID, deleter.sessionToken, 2001)).toBe("deleting");
    // The deleting device's session still finishes the deletion.
    expect(await logic.finishDelete(ID, deleter.sessionToken, 2001)).toBe(true);
  });

  it("keeps the deleting device's session when the sign-in started before the deletion", async () => {
    const { storage, logic, sessions } = await accountWith(2);
    const deleter = sessions[0]!;
    const gate = pauseNextHash();
    const signIn = logic.open(ID, "clerk:u1", dev("Laptop"), 2000);
    await gate.reached;
    await logic.beginDelete(ID, deleter.sessionToken, 2000);
    gate.release();
    expect(await signIn).toBe("deleting");
    const rows = [...storage.map.keys()].filter((k) => k.startsWith("d:")).sort();
    expect(rows).toEqual(sessions.map((s) => `d:${s.currentDeviceId}`).sort());
  });

  it("is refused outright once the deletion has begun", async () => {
    const { logic, sessions } = await accountWith(1);
    await logic.beginDelete(ID, sessions[0]!.sessionToken, 2000);
    expect(await logic.open(ID, "clerk:u1", dev("Laptop"), 2000)).toBe("deleting");
  });
});

/**
 * PR #1427 review: a crash or failed write between the deleting mark and the retry alarm must never leave a marked
 * account with no alarm, or its deletion waits on the player coming back.
 */
describe("a deleting account always has its retry alarm", () => {
  const isDeleting = (storage: MemoryStorage) => (storage.map.get("meta") as { deleting?: true }).deleting === true;

  it("sets the alarm before the mark: a failed mark leaves an alarm on an account that is not deleting", async () => {
    const { storage, logic, sessions } = await accountWith(1);
    const put = storage.put.bind(storage) as (key: string, value: unknown) => Promise<void>;
    storage.put = (async (key: string, value: unknown) => {
      if (key === "meta" && (value as { deleting?: true }).deleting) throw new Error("storage failed");
      return put(key, value);
    }) as MemoryStorage["put"];
    await expect(logic.beginDelete(ID, sessions[0]!.sessionToken, 2000)).rejects.toThrow("storage failed");
    expect(isDeleting(storage)).toBe(false);
    expect(storage.alarm).toBe(2000 + DELETE_RETRY_MS);
    // That alarm finds nothing to do, and the account carries on.
    expect(await logic.resumeDelete(null)).toBeNull();
    expect(await logic.list(ID, sessions[0]!.sessionToken, 2000)).not.toBe("deleting");
  });

  it("writes no mark when the alarm cannot be set", async () => {
    const { storage, logic, sessions } = await accountWith(1);
    storage.setAlarm = () => Promise.reject(new Error("alarm failed"));
    await expect(logic.beginDelete(ID, sessions[0]!.sessionToken, 2000)).rejects.toThrow("alarm failed");
    expect(isDeleting(storage)).toBe(false);
    expect(storage.alarm).toBeNull();
  });

  it("re-arms a deleting account found without an alarm, on any route that sees it", async () => {
    const { storage, logic, sessions } = await accountWith(1);
    const token = sessions[0]!.sessionToken;
    await logic.beginDelete(ID, token, 2000);
    expect(isDeleting(storage)).toBe(true);

    await storage.deleteAlarm();
    expect(await logic.list(ID, token, 3000)).toBe("deleting");
    expect(storage.alarm).toBe(3000 + DELETE_RETRY_MS);

    await storage.deleteAlarm();
    expect(await logic.open(ID, "clerk:u1", dev("Laptop"), 4000)).toBe("deleting");
    expect(storage.alarm).toBe(4000 + DELETE_RETRY_MS);

    await storage.deleteAlarm();
    expect(await logic.authorizeSpace(ID, token, "any", 5000)).toBe("deleting");
    expect(storage.alarm).toBe(5000 + DELETE_RETRY_MS);
  });

  it("leaves an alarm that is already set where it is", async () => {
    const { storage, logic, sessions } = await accountWith(1);
    await logic.beginDelete(ID, sessions[0]!.sessionToken, 2000);
    const set = storage.alarmsSet;
    expect(await logic.list(ID, sessions[0]!.sessionToken, 3000)).toBe("deleting");
    expect(storage.alarm).toBe(2000 + DELETE_RETRY_MS);
    expect(storage.alarmsSet).toBe(set);
  });
});
