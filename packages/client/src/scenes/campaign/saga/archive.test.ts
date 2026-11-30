import { describe, expect, it, vi } from "vitest";
import { archiveRun, type ArchiveDeps } from "./archive.js";

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

function setup(overrides: Partial<ArchiveDeps> = {}) {
  let alive = true;
  const log: string[] = [];
  const deps: ArchiveDeps = {
    abandon: async () => void log.push("abandon"),
    navigate: async () => {
      log.push("navigate");
      return true;
    },
    alive: () => alive,
    reconcile: async () => void log.push("reconcile"),
    failed: () => void log.push("failed"),
    ...overrides,
  };
  return { deps, log, leave: () => (alive = false) };
}

describe("archiveRun", () => {
  it("archives the run and hands over to the new roster", async () => {
    const { deps, log } = setup();
    await archiveRun(deps);
    expect(log).toEqual(["abandon", "navigate"]);
  });

  it("says a failed archive and does not hand over or read the shelf", async () => {
    const { deps, log } = setup({
      abandon: async () => {
        throw new Error("storage");
      },
    });
    await archiveRun(deps);
    expect(log).toEqual(["failed"]);
  });

  it("reads the shelf again before the page comes back when the hand-over is refused", async () => {
    const refresh = deferred<void>();
    const { deps, log } = setup({
      navigate: async () => false,
      reconcile: () => {
        log.push("reconcile started");
        return refresh.promise.then(() => void log.push("reconcile done"));
      },
    });
    const pending = archiveRun(deps);
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    // The refresh is slow: the page has not been given back (that is the reconcile's last step).
    expect(log).toEqual(["abandon", "reconcile started"]);
    refresh.resolve();
    await pending;
    expect(log).toEqual(["abandon", "reconcile started", "reconcile done"]);
  });

  it("an archive that finishes after the visit was left hands over nothing and reconciles nothing", async () => {
    const abandon = deferred<void>();
    const navigate = vi.fn(async () => true);
    const reconcile = vi.fn(async () => undefined);
    const failed = vi.fn();
    const { deps, leave } = setup({ abandon: () => abandon.promise, navigate, reconcile, failed });
    const pending = archiveRun(deps);
    leave();
    abandon.resolve();
    await pending;
    expect(navigate).not.toHaveBeenCalled();
    expect(reconcile).not.toHaveBeenCalled();
    expect(failed).not.toHaveBeenCalled();
  });

  it("a failed archive after the visit was left shows nothing", async () => {
    const abandon = deferred<void>();
    const failed = vi.fn();
    const { deps, leave } = setup({ abandon: () => abandon.promise, failed });
    const pending = archiveRun(deps);
    leave();
    abandon.reject(new Error("storage"));
    await pending;
    expect(failed).not.toHaveBeenCalled();
  });
});
