import { describe, expect, it, vi } from "vitest";
import { SigningGate, signRun, type SigningDeps } from "./signing.js";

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

function setup(overrides: Partial<SigningDeps<Run>> = {}, id = "run-1") {
  let alive = true;
  const log: string[] = [];
  const deps: SigningDeps<Run> = {
    start: async () => {
      log.push("start");
      return { id };
    },
    abandon: async (target) => void log.push(`abandon ${target}`),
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
    await signRun(deps, new SigningGate());
    expect(log).toEqual(["start", "navigate run-1"]);
  });

  it("gives the screen back with the reason when the write fails", async () => {
    const { deps, log } = setup({
      start: async () => {
        throw new Error("storage");
      },
    });
    await signRun(deps, new SigningGate());
    expect(log).toEqual(["release: failed: storage"]);
  });

  it("archives the run again when the hand-over is refused, and says so", async () => {
    const { deps, log } = setup({ navigate: async () => false });
    const gate = new SigningGate();
    await signRun(deps, gate);
    expect(log).toEqual(["start", "abandon run-1", "release: could not open"]);
    expect(gate.orphans.size).toBe(0);
  });

  it("keeps the run as an orphan when the hand-over is refused and the archive fails, and starts no run until it is cleaned up", async () => {
    let abandonFails = true;
    const { deps, log } = setup({
      navigate: async () => false,
      abandon: async (id) => {
        log.push(`abandon ${id}`);
        if (abandonFails) throw new Error("storage");
      },
    });
    const gate = new SigningGate();
    await signRun(deps, gate);
    expect([...gate.orphans]).toEqual(["run-1"]);
    expect(log.at(-1)).toBe("release: could not clean up");
    log.length = 0;
    await signRun(deps, gate);
    expect(log).toEqual(["abandon run-1", "release: failed: storage"]);
    expect(log).not.toContain("start");
    abandonFails = false;
    log.length = 0;
    await signRun({ ...deps, navigate: async () => true }, gate);
    expect(log).toEqual(["abandon run-1", "start"]);
    expect(gate.orphans.size).toBe(0);
  });

  it("a deferred start that finishes after the visit was left navigates nothing and shows nothing, and archives the run", async () => {
    const start = deferred<Run>();
    const navigate = vi.fn(async () => true);
    const release = vi.fn();
    const { deps, log, leave } = setup({ start: () => start.promise, navigate, release });
    const pending = signRun(deps, new SigningGate());
    // The write has started when the player leaves.
    await new Promise((resolve) => setTimeout(resolve, 0));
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
    const pending = signRun(deps, new SigningGate());
    // The write has started when the player leaves.
    await new Promise((resolve) => setTimeout(resolve, 0));
    leave();
    start.reject(new Error("storage"));
    await pending;
    expect(release).not.toHaveBeenCalled();
  });

  it("keeps the late run as an orphan when archiving it fails after the visit ended", async () => {
    const start = deferred<Run>();
    const { deps, leave } = setup({
      start: () => start.promise,
      abandon: async () => {
        throw new Error("storage");
      },
    });
    const gate = new SigningGate();
    const pending = signRun(deps, gate);
    // The write has started when the player leaves.
    await new Promise((resolve) => setTimeout(resolve, 0));
    leave();
    start.resolve({ id: "run-late" });
    await pending;
    expect([...gate.orphans]).toEqual(["run-late"]);
  });
});

describe("signing across visits", () => {
  it("serialises overlapping signings: B waits for A, then finds A's orphan before it creates anything", async () => {
    const startA = deferred<Run>();
    const gate = new SigningGate();
    const a = setup(
      {
        start: () => startA.promise,
        navigate: async () => false,
        abandon: async () => {
          throw new Error("storage");
        },
      },
      "run-a",
    );
    const b = setup(
      {
        abandon: async (id) => {
          b.log.push(`abandon ${id}`);
          throw new Error("storage");
        },
      },
      "run-b",
    );
    const signingA = signRun(a.deps, gate);
    // B opens (a new visit) while A's write is still pending, and asks to sign.
    const signingB = signRun(b.deps, gate);
    await Promise.resolve();
    expect(b.log).toEqual([]);
    startA.resolve({ id: "run-a" });
    await Promise.all([signingA, signingB]);
    // A's hand-over was refused and its clean-up failed: run-a is the orphan. B saw it, tried to archive it, and created nothing.
    expect([...gate.orphans]).toEqual(["run-a"]);
    expect(b.log).toEqual(["abandon run-a", "release: failed: storage"]);
    expect(b.log).not.toContain("start");
  });

  it("retains every unresolved orphan, not only the latest", async () => {
    const gate = new SigningGate();
    gate.add("run-a");
    gate.add("run-b");
    expect([...gate.orphans].sort()).toEqual(["run-a", "run-b"]);
    gate.resolve("run-a");
    expect([...gate.orphans]).toEqual(["run-b"]);
  });

  it("archives all orphans before the next run, and creates nothing for a visit that ended while it cleaned up", async () => {
    const gate = new SigningGate();
    gate.add("run-a");
    gate.add("run-b");
    const slow = deferred<void>();
    const start = vi.fn();
    const { deps, log, leave } = setup({
      start,
      abandon: async (id) => {
        log.push(`abandon ${id}`);
        if (id === "run-a") await slow.promise;
      },
    });
    const pending = signRun(deps, gate);
    leave();
    slow.resolve();
    await pending;
    expect(log).toEqual(["abandon run-a", "abandon run-b"]);
    expect(start).not.toHaveBeenCalled();
    expect(gate.orphans.size).toBe(0);
  });
});
