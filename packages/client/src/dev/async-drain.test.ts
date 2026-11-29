import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { installDrainTracker, type DrainTarget } from "./async-drain.js";

/** A target of real timers and a fetch the test settles by hand. */
function fakeTarget(): { target: DrainTarget; answer: () => void } {
  let answer = (): void => undefined;
  const target: DrainTarget = {
    setTimeout: (handler, timeout, ...args) =>
      setTimeout(handler as (...a: unknown[]) => void, timeout, ...args) as unknown as number,
    clearTimeout: (id) => clearTimeout(id),
    fetch: () =>
      new Promise<Response>((resolve) => {
        answer = () => resolve(new Response("ok"));
      }),
  };
  return { target, answer: () => answer() };
}

describe("installDrainTracker", () => {
  it("waits for a timer armed before the snapshot, and not for one armed after", async () => {
    const { target } = fakeTarget();
    const drain = installDrainTracker(target, null);
    const log: string[] = [];
    target.setTimeout(() => log.push("old screen wrote"), 40);
    const snapshot = drain.snapshot();
    target.setTimeout(() => log.push("next screen"), 400);
    await drain.settled(snapshot, 1000);
    expect(log).toEqual(["old screen wrote"]);
    expect(drain.pending().timers).toBe(1);
  });

  it("counts a cleared timer as finished", async () => {
    const { target } = fakeTarget();
    const drain = installDrainTracker(target, null);
    const id = target.setTimeout(() => undefined, 300);
    const snapshot = drain.snapshot();
    target.clearTimeout(id);
    await drain.settled(snapshot, 50);
  });

  it("waits for a fetch in flight, and rejects naming it when it never settles", async () => {
    const { target, answer } = fakeTarget();
    const drain = installDrainTracker(target, null);
    void target.fetch!("/late");
    await expect(drain.settled(drain.snapshot(), 30)).rejects.toThrow(/a fetch/);
    const snapshot = drain.snapshot();
    const settled = drain.settled(snapshot, 1000);
    answer();
    await settled;
    expect(drain.pending().fetches).toBe(0);
  });

  it("leaves a timer longer than its cap alone", async () => {
    const { target } = fakeTarget();
    const drain = installDrainTracker(target, null, 100);
    const id = target.setTimeout(() => undefined, 10_000);
    await drain.settled(drain.snapshot(), 20);
    target.clearTimeout(id);
  });

  it("waits for an IndexedDB transaction to complete", async () => {
    const { target } = fakeTarget();
    const drain = installDrainTracker(target, IDBDatabase);
    const db = await new Promise<IDBDatabase>((resolve) => {
      const open = indexedDB.open("mc-drain-test", 1);
      open.onupgradeneeded = () => open.result.createObjectStore("rows");
      open.onsuccess = () => resolve(open.result);
    });
    const tx = db.transaction("rows", "readwrite");
    tx.objectStore("rows").put({ late: true }, "row");
    let done = false;
    tx.addEventListener("complete", () => (done = true));
    await drain.settled(drain.snapshot(), 1000);
    expect(done).toBe(true);
    expect(drain.pending().transactions).toBe(0);
    db.close();
  });
});
