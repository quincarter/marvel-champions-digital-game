/**
 * A sign-in that is part-way through when the account's deletion begins (PR #1427 review): `open` hashes the new
 * session's token, and `beginDelete` can mark the account `deleting` during that await. The sign-in must then write
 * no session and sign no device out, least of all the one deleting the account.
 */
import { describe, expect, it, vi } from "vitest";
import { MAX_DEVICES_PER_ACCOUNT, type AccountSession, type DeviceList } from "./account-protocol.js";
import { AccountLogic } from "./account.js";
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
