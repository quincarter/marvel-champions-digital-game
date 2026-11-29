import { describe, expect, it } from "vitest";
import { guarded } from "./visit-guard.js";

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe("guarded", () => {
  it("hands the answer on while the visit is current", async () => {
    const visit = new AbortController();
    const seen: string[] = [];
    await guarded(visit.signal, async () => "done", { onDone: (v) => seen.push(v), onError: () => seen.push("error") });
    expect(seen).toEqual(["done"]);
  });

  it("drops the answer of a visit that was left and reopened while it was pending (a deferred start)", async () => {
    const first = deferred<string>();
    const old = new AbortController();
    const seen: string[] = [];
    const pending = guarded(old.signal, () => first.promise, {
      onDone: (v) => seen.push(v),
      onError: () => seen.push("error"),
    });
    // The host aborts the old visit's signal when the next visit opens.
    old.abort();
    first.resolve("signed");
    await pending;
    expect(seen).toEqual([]);
  });

  it("drops a failure the same way, and never rejects", async () => {
    const failing = deferred<string>();
    const old = new AbortController();
    const seen: string[] = [];
    const pending = guarded(old.signal, () => failing.promise, {
      onDone: () => seen.push("done"),
      onError: () => seen.push("error"),
    });
    old.abort();
    failing.reject(new Error("storage"));
    await expect(pending).resolves.toBeUndefined();
    expect(seen).toEqual([]);
  });

  it("reports a failure of the current visit", async () => {
    const visit = new AbortController();
    const seen: string[] = [];
    await guarded(
      visit.signal,
      async () => {
        throw new Error("storage");
      },
      { onDone: () => seen.push("done"), onError: (e) => seen.push((e as Error).message) },
    );
    expect(seen).toEqual(["storage"]);
  });
});

describe("guarded: the edges", () => {
  it("never starts the work of a visit that is already over", async () => {
    const visit = new AbortController();
    visit.abort();
    let started = false;
    await guarded(
      visit.signal,
      async () => {
        started = true;
        return 1;
      },
      { onDone: () => undefined, onError: () => undefined },
    );
    expect(started).toBe(false);
  });

  it("does not turn a handler that throws into a failure of the work, and does not reject", async () => {
    const visit = new AbortController();
    const seen: string[] = [];
    await expect(
      guarded(visit.signal, async () => "saved", {
        onDone: () => {
          throw new Error("screen bug");
        },
        onError: () => seen.push("offered a retry"),
        onHandlerError: (error) => seen.push(`reported: ${(error as Error).message}`),
      }),
    ).resolves.toBeUndefined();
    expect(seen).toEqual(["reported: screen bug"]);
  });

  it("survives an error handler that throws and a reporter that throws", async () => {
    const visit = new AbortController();
    await expect(
      guarded(
        visit.signal,
        async () => {
          throw new Error("storage");
        },
        {
          onDone: () => undefined,
          onError: () => {
            throw new Error("bug");
          },
          onHandlerError: () => {
            throw new Error("reporter bug");
          },
        },
      ),
    ).resolves.toBeUndefined();
  });
});
