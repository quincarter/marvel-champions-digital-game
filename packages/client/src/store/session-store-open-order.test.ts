import { afterEach, describe, expect, test } from "vitest";
import type { EngineHost } from "../engine/host.js";
import { SessionStore } from "./session-store.js";
import { setBeforeResume } from "./resume-hook.js";

/**
 * The host swaps its one session when a call completes and a begun call cannot be cancelled, so the store opens games one at a time
 * in the order asked, device sync included: a slow, older resume (or its slow sync) can never land after, and replace, a newer game,
 * and an open whose visit ended before it reached the host does nothing and leaves the session as it was.
 */
function stubHost(landed: string[], gates: Map<string, Promise<void>> = new Map()): EngineHost {
  const update = { state: { rng: { draws: 0 } }, events: [], version: 0 };
  return {
    subscribe: () => () => undefined,
    resume: async (gameId: string) => {
      await gates.get(gameId);
      landed.push(gameId);
      return update;
    },
    start: async () => {
      landed.push("start");
      return update;
    },
  } as unknown as EngineHost;
}

const deferred = () => {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => (release = resolve));
  return { promise, release };
};

afterEach(() => setBeforeResume(null));

describe("SessionStore opens", () => {
  test("a slow older resume lands before the newer game, never after it", async () => {
    const landed: string[] = [];
    const slow = deferred();
    const store = new SessionStore(stubHost(landed, new Map([["old", slow.promise]])));
    const first = store.resume("old", { sync: false });
    const second = store.resume("new", { sync: false });
    await Promise.resolve();
    expect(landed).toEqual([]);
    slow.release();
    await Promise.all([first, second]);
    expect(landed).toEqual(["old", "new"]);
  });

  test("with device sync on and slow, an older resume cannot enter after a newer start", async () => {
    const landed: string[] = [];
    const sync = deferred();
    setBeforeResume(async (gameId) => {
      if (gameId === "old") await sync.promise;
    });
    const store = new SessionStore(stubHost(landed));
    const older = store.resume("old");
    const newer = store.start({ scenarioId: "rhino", difficulty: "standard", players: [], seed: 1 } as never);
    // The newer open waits behind the older one's sync: nothing has landed.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(landed).toEqual([]);
    sync.release();
    await Promise.all([older, newer]);
    // The older resume completes first, then the newer game replaces it: the newest asked is the last to land.
    expect(landed).toEqual(["old", "start"]);
  });

  test("an open whose visit ended before its turn does nothing", async () => {
    const landed: string[] = [];
    const slow = deferred();
    const store = new SessionStore(stubHost(landed, new Map([["old", slow.promise]])));
    const first = store.resume("old", { sync: false });
    const control = new AbortController();
    const queued = store.resume("late", { sync: false, signal: control.signal });
    control.abort();
    slow.release();
    await Promise.all([first, queued]);
    expect(landed).toEqual(["old"]);
  });

  test("an open aborted during its own device sync never reaches the host and does not reset the session", async () => {
    const landed: string[] = [];
    const sync = deferred();
    setBeforeResume(async () => sync.promise);
    const store = new SessionStore(stubHost(landed));
    const control = new AbortController();
    const states: string[] = [];
    store.subscribe((state) => states.push(state.status));
    const opening = store.resume("old", { signal: control.signal });
    control.abort();
    sync.release();
    await opening;
    expect(landed).toEqual([]);
    // Never "starting": the session was left as it was.
    expect(states).not.toContain("starting");
  });
});
