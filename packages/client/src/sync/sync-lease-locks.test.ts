import { describe, expect, test } from "vitest";
import { LEASE_KEY, LeaseLocks } from "./sync-lease-locks.js";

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

const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

function instances() {
  const storage = new MapStorage();
  const clock = { now: 1_000 };
  const options = { now: () => clock.now, settleMs: 0, pollMs: 2, ttlMs: 10_000, channel: null };
  return { storage, clock, a: new LeaseLocks(storage, options), b: new LeaseLocks(storage, options) };
}

describe("LeaseLocks", () => {
  test("one holder at a time; an available-only request is refused, a waiting one runs after", async () => {
    const { a, b } = instances();
    let release!: () => void;
    const holding = a.request("x", {}, () => new Promise<string>((resolve) => (release = () => resolve("a"))));
    await tick();
    expect(await b.request("x", { ifAvailable: true }, async (granted) => granted)).toBe(false);
    let ran = false;
    const waiting = b.request("x", {}, async () => (ran = true));
    await tick();
    expect(ran).toBe(false);
    release();
    expect(await holding).toBe("a");
    expect(await waiting).toBe(true);
  });

  test("an instance queues its own requests like another's", async () => {
    const { a } = instances();
    let release!: () => void;
    const holding = a.request("x", {}, () => new Promise<void>((resolve) => (release = resolve)));
    await tick();
    expect(await a.request("x", { ifAvailable: true }, async (granted) => granted)).toBe(false);
    release();
    await holding;
    expect(await a.request("x", { ifAvailable: true }, async (granted) => granted)).toBe(true);
  });

  test("a lease its crashed holder never released expires and frees the next request", async () => {
    const { storage, clock, b } = instances();
    storage.setItem(LEASE_KEY, JSON.stringify({ owner: "crashed", expires: clock.now + 10_000 }));
    expect(await b.request("x", { ifAvailable: true }, async (granted) => granted)).toBe(false);
    clock.now += 10_001;
    expect(await b.request("x", { ifAvailable: true }, async (granted) => granted)).toBe(true);
    expect(storage.getItem(LEASE_KEY)).toBeNull();
  });

  test("a write that loses the race to another instance is read back as not ours", async () => {
    const storage = new MapStorage();
    const rival = JSON.stringify({ owner: "rival", expires: 99_999 });
    const a = new LeaseLocks(storage, {
      now: () => 1_000,
      settleMs: 1,
      channel: null,
      sleep: async () => storage.setItem(LEASE_KEY, rival),
    });
    let ran = false;
    expect(await a.request("x", { ifAvailable: true }, async (granted) => (ran = granted))).toBe(false);
    expect(ran).toBe(false);
  });

  test("storage that throws rejects before the callback runs; an abort ends a wait", async () => {
    const { storage, a, b } = instances();
    storage.setItem = () => {
      throw new Error("blocked");
    };
    let ran = false;
    await expect(
      a.request("x", {}, async () => {
        ran = true;
      }),
    ).rejects.toThrow();
    expect(ran).toBe(false);
    const ok = instances();
    let release!: () => void;
    const holding = ok.a.request("x", {}, () => new Promise<void>((resolve) => (release = resolve)));
    await tick();
    const abort = new AbortController();
    const waiting = ok.b.request("x", { signal: abort.signal }, async () => 1);
    abort.abort();
    await expect(waiting).rejects.toThrow();
    release();
    await holding;
    void b;
  });
});
