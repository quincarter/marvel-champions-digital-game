/** The seat token store resolves a save only once its IndexedDB transaction completes, never on the request alone. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { IDBFactory } from "fake-indexeddb";
import { IdbSeatTokenStore } from "./room-seat-store.js";

/** A fake IndexedDB: `put` reports request success, then the transaction aborts while `abortPuts` is set. */
function fakeIdb(control: { abortPuts: boolean; open?: "fails" | "throws" }) {
  const stored = new Map<string, unknown>();
  let closed = false;
  const db = {
    onclose: null as (() => void) | null,
    close: () => undefined,
    /** The browser closes the connection under the page. */
    lose(told = true) {
      closed = true;
      if (told) this.onclose?.();
    },
    transaction() {
      if (closed) throw new Error("InvalidStateError");
      const tx: Record<string, any> = { error: null };
      tx.objectStore = () => ({
        get(roomId: string) {
          const request: Record<string, any> = { result: stored.get(roomId) };
          setTimeout(() => request.onsuccess?.(), 0);
          return request;
        },
        put(value: Record<string, string>) {
          const request: Record<string, any> = { result: value.roomId };
          setTimeout(() => {
            request.onsuccess?.();
            if (control.abortPuts) {
              tx.error = new Error("QuotaExceededError");
              tx.onabort?.();
            } else {
              stored.set(value.roomId!, value);
              tx.oncomplete?.();
            }
          }, 0);
          return request;
        },
      });
      return tx;
    },
  };
  const factory = {
    open() {
      if (control.open === "throws") throw new Error("SecurityError");
      const request: Record<string, any> = { result: db };
      setTimeout(() => {
        if (control.open === "fails") return request.onerror?.();
        closed = false;
        request.onsuccess?.();
      }, 0);
      return request;
    },
  };
  return { factory, stored, db };
}

describe("IdbSeatTokenStore durability", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("rejects a save whose request succeeds but whose transaction aborts, and a retry then commits", async () => {
    const control = { abortPuts: true };
    const { factory, stored } = fakeIdb(control);
    vi.stubGlobal("indexedDB", factory);
    const store = new IdbSeatTokenStore();
    const record = { roomId: "r", tokens: { a: "t" }, savedAt: 1 };
    await expect(store.save(record)).rejects.toThrow("QuotaExceededError");
    expect(stored.size).toBe(0);
    control.abortPuts = false;
    await expect(store.save(record)).resolves.toBeUndefined();
    expect(stored.size).toBe(1);
  });

  it("opens again after a failed open, one that threw, and a connection the browser closed", async () => {
    const control: Parameters<typeof fakeIdb>[0] = { abortPuts: false, open: "fails" };
    const { factory, stored, db } = fakeIdb(control);
    vi.stubGlobal("indexedDB", factory);
    const store = new IdbSeatTokenStore();
    const save = (roomId: string) => store.save({ roomId, tokens: { a: "t" }, savedAt: 1 });
    await expect(save("r1")).rejects.toThrow("could not open");
    control.open = "throws";
    await expect(save("r1")).rejects.toThrow("SecurityError");
    delete control.open;
    await save("r1");
    db.lose();
    await save("r2");
    expect([...stored.keys()]).toEqual(["r1", "r2"]);
    // The page is not always told.
    db.lose(false);
    await expect(save("r3")).rejects.toThrow("InvalidStateError");
    await save("r3");
    expect(stored.has("r3")).toBe(true);
  });
});

describe("a seat token store whose browser leaves it waiting", () => {
  const record = (tokens: Record<string, string>) => ({ roomId: "r", tokens, savedAt: 1 });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("opens again after an open that never ended, and nothing old comes through the first one", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const real = new IDBFactory();
    const waiting: (() => void)[] = [];
    const closed = vi.fn();
    vi.stubGlobal("indexedDB", {
      open: () => {
        const request: Record<string, any> = { result: { close: closed, transaction: vi.fn() } };
        waiting.push(() => request.onsuccess());
        return request;
      },
    });
    const store = new IdbSeatTokenStore();
    const first = expect(store.save(record({ s1: "old" }))).rejects.toThrow("did not open");
    const second = expect(store.save(record({ s1: "older" }))).rejects.toThrow("did not open");
    await vi.advanceTimersByTimeAsync(2_500);
    await Promise.all([first, second]);
    expect(waiting).toHaveLength(1);
    vi.stubGlobal("indexedDB", real);
    vi.useRealTimers();
    await store.save(record({ s1: "new" }));
    // The first connection comes after all: closed, and the good one stays in use.
    waiting[0]!();
    expect(closed).toHaveBeenCalledOnce();
    await store.save(record({ s1: "new", s2: "x" }), { s1: "new" });
    // After a reload.
    expect((await new IdbSeatTokenStore().load("r"))!.tokens).toEqual({ s1: "new", s2: "x" });
  });

  it("aborts a transaction that never ends, and the next save goes through", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const abort = vi.fn();
    const close = vi.fn();
    let opened = 0;
    const put = vi.fn();
    // The first connection is the one that is stuck.
    const transaction = (stuck: boolean) => () => {
      const tx: Record<string, any> = { abort };
      tx.objectStore = () => ({
        get: () => {
          const request: Record<string, any> = { result: undefined };
          if (!stuck) queueMicrotask(() => (request.onsuccess(), tx.oncomplete()));
          return request;
        },
        put,
      });
      return tx;
    };
    vi.stubGlobal("indexedDB", {
      open: () => {
        const request: Record<string, any> = { result: { transaction: transaction(++opened === 1), close } };
        queueMicrotask(() => request.onsuccess());
        return request;
      },
    });
    const store = new IdbSeatTokenStore();
    const first = expect(store.save(record({ s1: "old" }))).rejects.toThrow("did not answer");
    await vi.advanceTimersByTimeAsync(2_500);
    await first;
    expect(abort).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledOnce();
    await store.save(record({ s1: "new" }));
    expect(put.mock.calls).toEqual([[record({ s1: "new" })]]);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("two tabs of one browser saving the same room's seats", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps one claim secret, whichever tab asks first, and the other tokens", async () => {
    vi.stubGlobal("indexedDB", new IDBFactory());
    const one = new IdbSeatTokenStore();
    const two = new IdbSeatTokenStore();
    await one.save({ roomId: "r", tokens: { s2: "mine" }, savedAt: 1 });
    const kept = await Promise.all([one.keep("r", "claim:", "a", 2), two.keep("r", "claim:", "b", 2)]);
    expect(kept[0]).toBe(kept[1]);
    expect((await one.load("r"))!.tokens).toEqual({ s2: "mine", "claim:": kept[0] });
  });

  it("changes only what each tab changed, even at the same moment", async () => {
    vi.stubGlobal("indexedDB", new IDBFactory());
    const one = new IdbSeatTokenStore();
    const two = new IdbSeatTokenStore();
    const record = (tokens: Record<string, string>) => ({ roomId: "r", tokens, savedAt: 1 });
    await one.save(record({ s1: "old", s2: "mine" }));
    // The other tab took s1 over: its new token stays, whichever tab writes first.
    await Promise.all([two.save(record({ s1: "new" })), one.save(record({ s2: "mine" }), { s1: "old", s2: "mine" })]);
    expect((await one.load("r"))!.tokens).toEqual({ s1: "new", s2: "mine" });
    // Nor does a tab that has not heard yet put the old one back.
    await one.save(record({ s1: "old", s2: "mine", s3: "x" }), { s1: "old", s2: "mine" });
    expect((await one.load("r"))!.tokens).toEqual({ s1: "new", s2: "mine", s3: "x" });
    await two.save(record({}), { s1: "new" });
    await one.save(record({}), { s1: "old", s2: "mine", s3: "x" });
    expect(await one.load("r")).toBeNull();
  });
});
