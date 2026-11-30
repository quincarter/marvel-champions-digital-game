import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { IdbKeyValue, MemoryKeyValue, persistentSignal, type KeyValueStorage } from "./persistent-signal.js";

describe("persistentSignal", () => {
  it("starts at the initial value and takes the stored one once it is read", async () => {
    const storage = new MemoryKeyValue();
    storage.values.set("tab", "stats");
    const tab = persistentSignal(storage, "tab", "decks");
    expect(tab.get()).toBe("decks");
    await tab.ready;
    expect(tab.get()).toBe("stats");
  });

  it("writes every set back", async () => {
    const storage = new MemoryKeyValue();
    const tab = persistentSignal(storage, "tab", "decks");
    await tab.ready;
    tab.set("cards");
    await Promise.resolve();
    expect(storage.values.get("tab")).toBe("cards");
  });

  it("keeps the player's choice when it is made before the read answers", async () => {
    let answer: (value: unknown) => void = () => {};
    const slow: KeyValueStorage = {
      get: () => new Promise((resolve) => (answer = resolve)),
      set: async () => {},
    };
    const tab = persistentSignal(slow, "tab", "decks");
    tab.set("cards");
    answer("stats");
    await tab.ready;
    expect(tab.get()).toBe("cards");
  });

  it("ignores a stored value the validator does not understand", async () => {
    const storage = new MemoryKeyValue();
    storage.values.set("n", "not a number");
    const n = persistentSignal(storage, "n", 3, (stored) => (typeof stored === "number" ? stored : undefined));
    await n.ready;
    expect(n.get()).toBe(3);
  });

  it("keeps working in memory when the storage fails", async () => {
    const broken: KeyValueStorage = {
      get: () => Promise.reject(new Error("no storage")),
      set: () => Promise.reject(new Error("no storage")),
    };
    const n = persistentSignal(broken, "n", 1);
    await n.ready;
    n.set(2);
    expect(n.get()).toBe(2);
  });

  it("round-trips through IndexedDB", async () => {
    const storage = new IdbKeyValue();
    const first = persistentSignal(storage, "round", { a: 1 });
    await first.ready;
    first.set({ a: 2 });
    await new Promise((resolve) => setTimeout(resolve, 50));
    const second = persistentSignal(new IdbKeyValue(), "round", { a: 0 });
    await second.ready;
    expect(second.get()).toEqual({ a: 2 });
  });
});
