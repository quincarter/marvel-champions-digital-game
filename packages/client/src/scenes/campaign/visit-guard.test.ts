import { describe, expect, it } from "vitest";
import { guarded, VisitGuard } from "./visit-guard.js";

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
    const guard = new VisitGuard();
    const signal = guard.begin();
    const seen: string[] = [];
    await guarded(signal, async () => "done", { onDone: (v) => seen.push(v), onError: () => seen.push("error") });
    expect(seen).toEqual(["done"]);
  });

  it("drops the answer of a visit that was left and reopened while it was pending (a deferred start)", async () => {
    const guard = new VisitGuard();
    const first = deferred<string>();
    const old = guard.begin();
    const seen: string[] = [];
    const pending = guarded(old, () => first.promise, { onDone: (v) => seen.push(v), onError: () => seen.push("error") });
    guard.begin();
    first.resolve("signed");
    await pending;
    expect(seen).toEqual([]);
  });

  it("drops a failure the same way, and never rejects", async () => {
    const guard = new VisitGuard();
    const failing = deferred<string>();
    const old = guard.begin();
    const seen: string[] = [];
    const pending = guarded(old, () => failing.promise, { onDone: () => seen.push("done"), onError: () => seen.push("error") });
    guard.end();
    failing.reject(new Error("storage"));
    await expect(pending).resolves.toBeUndefined();
    expect(seen).toEqual([]);
  });

  it("reports a failure of the current visit", async () => {
    const guard = new VisitGuard();
    const signal = guard.begin();
    const seen: string[] = [];
    await guarded(
      signal,
      async () => {
        throw new Error("storage");
      },
      { onDone: () => seen.push("done"), onError: (e) => seen.push((e as Error).message) },
    );
    expect(seen).toEqual(["storage"]);
  });
});
