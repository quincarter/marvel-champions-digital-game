import { describe, expect, it, vi } from "vitest";
import { signRun, type Orphan, type SigningDeps } from "./signing.js";

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

interface Run {
  readonly id: string;
}

function setup(overrides: Partial<SigningDeps<Run>> = {}) {
  let alive = true;
  const log: string[] = [];
  const deps: SigningDeps<Run> = {
    start: async () => {
      log.push("start");
      return { id: "run-1" };
    },
    abandon: async (id) => void log.push(`abandon ${id}`),
    navigate: async (record) => {
      log.push(`navigate ${record.id}`);
      return true;
    },
    alive: () => alive,
    release: (message) => void log.push(`release: ${message}`),
    messages: {
      fallback: "could not open",
      orphaned: "could not clean up",
      failed: (e) => `failed: ${(e as Error).message}`,
    },
    ...overrides,
  };
  return { deps, log, leave: () => (alive = false) };
}

describe("signRun", () => {
  it("writes the run and hands over to it", async () => {
    const { deps, log } = setup();
    const orphan: Orphan = { id: null };
    await signRun(deps, orphan);
    expect(log).toEqual(["start", "navigate run-1"]);
  });

  it("gives the screen back with the reason when the write fails", async () => {
    const { deps, log } = setup({
      start: async () => {
        throw new Error("storage");
      },
    });
    await signRun(deps, { id: null });
    expect(log).toEqual(["release: failed: storage"]);
  });

  it("archives the run again when the hand-over is refused, and says so", async () => {
    const { deps, log } = setup({ navigate: async () => false });
    const orphan: Orphan = { id: null };
    await signRun(deps, orphan);
    expect(log).toEqual(["start", "abandon run-1", "release: could not open"]);
    expect(orphan.id).toBeNull();
  });

  it("keeps the run as an orphan when the hand-over is refused and the archive fails, says so, and starts no second run until it is cleaned up", async () => {
    let abandonFails = true;
    const { deps, log } = setup({
      navigate: async () => false,
      abandon: async (id) => {
        log.push(`abandon ${id}`);
        if (abandonFails) throw new Error("storage");
      },
    });
    const orphan: Orphan = { id: null };
    await signRun(deps, orphan);
    expect(orphan.id).toBe("run-1");
    expect(log.at(-1)).toBe("release: could not clean up");
    // Signing again while the clean-up still fails: no second run is made.
    log.length = 0;
    await signRun(deps, orphan);
    expect(log).toEqual(["abandon run-1", "release: failed: storage"]);
    expect(log).not.toContain("start");
    expect(orphan.id).toBe("run-1");
    // Once the clean-up works the orphan is gone and signing goes on.
    abandonFails = false;
    log.length = 0;
    await signRun({ ...deps, navigate: async () => true }, orphan);
    expect(log).toEqual(["abandon run-1", "start"]);
    expect(orphan.id).toBeNull();
  });

  it("a deferred start that finishes after the visit was left navigates nothing and shows nothing, and archives the run", async () => {
    const start = deferred<Run>();
    const navigate = vi.fn(async () => true);
    const release = vi.fn();
    const { deps, log, leave } = setup({ start: () => start.promise, navigate, release });
    const pending = signRun(deps, { id: null });
    // The player went Back and reopened the Roster while the write was pending.
    leave();
    start.resolve({ id: "run-late" });
    await pending;
    expect(navigate).not.toHaveBeenCalled();
    expect(release).not.toHaveBeenCalled();
    expect(log).toEqual(["abandon run-late"]);
  });

  it("a deferred start that fails after the visit was left shows nothing in the new visit", async () => {
    const start = deferred<Run>();
    const release = vi.fn();
    const { deps, leave } = setup({ start: () => start.promise, release });
    const pending = signRun(deps, { id: null });
    leave();
    start.reject(new Error("storage"));
    await pending;
    expect(release).not.toHaveBeenCalled();
  });

  it("keeps the late run as the orphan when archiving it fails after the visit ended", async () => {
    const start = deferred<Run>();
    const { deps, leave } = setup({
      start: () => start.promise,
      abandon: async () => {
        throw new Error("storage");
      },
    });
    const orphan: Orphan = { id: null };
    const pending = signRun(deps, orphan);
    leave();
    start.resolve({ id: "run-late" });
    await pending;
    expect(orphan.id).toBe("run-late");
  });
});
