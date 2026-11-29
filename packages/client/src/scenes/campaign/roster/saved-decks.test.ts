import type { Deck } from "@mc/content";
import { describe, expect, it } from "vitest";
import { SavedDecks } from "./saved-decks.js";

const deck = (id: string): Deck => ({ id }) as unknown as Deck;

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe("SavedDecks", () => {
  it("reads the list, and says so while it does", async () => {
    const saved = new SavedDecks();
    const read = deferred<Deck[]>();
    const pending = saved.load(
      () => read.promise,
      () => true,
      () => undefined,
    );
    expect(saved.status).toBe("loading");
    read.resolve([deck("a")]);
    await pending;
    expect(saved.status).toBe("ready");
    expect(saved.decks.map((d) => d.id)).toEqual(["a"]);
  });

  it("shows none of the last visit's decks when reopened with a changed list, until the new read answers", async () => {
    const saved = new SavedDecks();
    await saved.load(
      async () => [deck("old-a"), deck("old-b")],
      () => true,
      () => undefined,
    );
    saved.reset();
    expect(saved.decks).toEqual([]);
    expect(saved.status).toBe("loading");
    await saved.load(
      async () => [deck("new")],
      () => true,
      () => undefined,
    );
    expect(saved.decks.map((d) => d.id)).toEqual(["new"]);
  });

  it("says a rejected read, keeps no stale decks, and a retry that works clears it", async () => {
    const saved = new SavedDecks();
    await saved.load(
      async () => [deck("old")],
      () => true,
      () => undefined,
    );
    saved.reset();
    await saved.load(
      () => Promise.reject(new Error("storage")),
      () => true,
      () => undefined,
    );
    expect(saved.status).toBe("failed");
    expect(saved.decks).toEqual([]);
    await saved.load(
      async () => [deck("a")],
      () => true,
      () => undefined,
    );
    expect(saved.status).toBe("ready");
  });

  it("ignores a read that finishes after the visit ended or after a newer read started", async () => {
    const saved = new SavedDecks();
    const first = deferred<Deck[]>();
    let alive = true;
    const a = saved.load(
      () => first.promise,
      () => alive,
      () => undefined,
    );
    const second = deferred<Deck[]>();
    const b = saved.load(
      () => second.promise,
      () => alive,
      () => undefined,
    );
    second.resolve([deck("newer")]);
    await b;
    first.resolve([deck("older")]);
    await a;
    expect(saved.decks.map((d) => d.id)).toEqual(["newer"]);
    saved.reset();
    const late = deferred<Deck[]>();
    const c = saved.load(
      () => late.promise,
      () => alive,
      () => undefined,
    );
    alive = false;
    late.resolve([deck("x")]);
    await c;
    expect(saved.decks).toEqual([]);
  });
});
