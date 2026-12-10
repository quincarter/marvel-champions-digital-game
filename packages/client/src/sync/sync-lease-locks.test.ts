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

  test("storage that throws rejects before the callback runs", async () => {
    const { storage, a } = instances();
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
  });

  test("an abort ends a wait without running its callback", async () => {
    const { a, b } = instances();
    let release!: () => void;
    const holding = a.request("x", {}, () => new Promise<void>((resolve) => (release = resolve)));
    await tick();
    const abort = new AbortController();
    let ran = false;
    const waiting = b.request("x", { signal: abort.signal }, async () => (ran = true));
    abort.abort();
    await expect(waiting).rejects.toThrow();
    release();
    await holding;
    expect(ran).toBe(false);
  });

  test("with a settle delay one instance still holds once: an available-only request beside a waiting one", async () => {
    const storage = new MapStorage();
    const clock = { now: 1_000 };
    const options = { now: () => clock.now, settleMs: 5, pollMs: 2, ttlMs: 10_000, channel: null };
    const a = new LeaseLocks(storage, options);
    const b = new LeaseLocks(storage, options);
    let inside = 0;
    let overlap = false;
    const work = async () => {
      inside++;
      if (inside > 1) overlap = true;
      await tick();
      inside--;
    };
    const first = a.request("x", { ifAvailable: true }, async (granted) => (granted ? (await work(), true) : false));
    const second = a.request("x", { ifAvailable: true }, async (granted) => (granted ? (await work(), true) : false));
    const third = a.request("x", {}, async () => (await work(), "waited"));
    const fourth = a.request("x", {}, async () => (await work(), "waited"));
    expect(await first).toBe(true);
    expect(await second).toBe(false);
    expect(await third).toBe("waited");
    expect(await fourth).toBe("waited");
    expect(overlap).toBe(false);
    // While the first holds, another instance is refused; when it ends the lease is gone for the next.
    let release!: () => void;
    const holding = a.request("x", {}, () => new Promise<void>((resolve) => (release = resolve)));
    await tick();
    await tick();
    expect(await b.request("x", { ifAvailable: true }, async (granted) => granted)).toBe(false);
    release();
    await holding;
    expect(storage.getItem(LEASE_KEY)).toBeNull();
    expect(await b.request("x", { ifAvailable: true }, async (granted) => granted)).toBe(true);
  });

  test("a holder that outlives its ttl without renewing does not overwrite the instance that took over", async () => {
    const { storage, clock, a, b } = instances();
    let release!: () => void;
    const holding = a.request("x", {}, () => new Promise<void>((resolve) => (release = resolve)));
    await tick();
    // The lease lapsed (a stalled page) and b took it.
    clock.now += 10_001;
    let releaseB!: () => void;
    const taken = b.request("x", {}, () => new Promise<void>((resolve) => (releaseB = resolve)));
    await tick();
    const owner = storage.getItem(LEASE_KEY);
    expect(owner).not.toBeNull();
    // a's renewal fires (shortened here by the real ttl/3 interval) but must see the lease is not its own.
    await new Promise((resolve) => setTimeout(resolve, 3_400));
    expect(storage.getItem(LEASE_KEY)).toBe(owner);
    release();
    await holding;
    expect(storage.getItem(LEASE_KEY)).toBe(owner);
    releaseB();
    await taken;
    expect(storage.getItem(LEASE_KEY)).toBeNull();
  }, 10_000);

  test("a page hide releases a lease it holds, so the next start need not wait for expiry", async () => {
    const { storage, a, b } = instances();
    const holding = a.request("x", {}, () => new Promise<void>(() => {}));
    void holding;
    await tick();
    expect(await b.request("x", { ifAvailable: true }, async (granted) => granted)).toBe(false);
    a.release();
    expect(storage.getItem(LEASE_KEY)).toBeNull();
    expect(await b.request("x", { ifAvailable: true }, async (granted) => granted)).toBe(true);
    a.dispose();
  });

  test("a release message on the channel wakes a waiter before its poll", async () => {
    const storage = new MapStorage();
    const channels: FakeChannel[] = [];
    const make = () => {
      const channel = new FakeChannel(channels);
      return new LeaseLocks(storage, { settleMs: 0, pollMs: 60_000, channel });
    };
    const a = make();
    const b = make();
    let release!: () => void;
    const holding = a.request("x", {}, () => new Promise<void>((resolve) => (release = resolve)));
    await tick();
    const waiting = b.request("x", {}, async () => "ran");
    await tick();
    release();
    await holding;
    expect(await waiting).toBe("ran");
    a.dispose();
    b.dispose();
    expect(channels.every((channel) => channel.closed)).toBe(true);
  });
});

class FakeChannel {
  onmessage: ((event: unknown) => void) | null = null;
  closed = false;
  constructor(readonly all: FakeChannel[]) {
    all.push(this);
  }
  postMessage(message: unknown) {
    for (const other of this.all) if (other !== this) other.onmessage?.({ data: message });
  }
  close() {
    this.closed = true;
  }
}
