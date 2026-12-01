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
  test("a slow older resume already at the host lands before the newer game, never after it", async () => {
    const landed: string[] = [];
    const slow = deferred();
    const store = new SessionStore(stubHost(landed, new Map([["old", slow.promise]])));
    const first = store.resume("old", { sync: false });
    // The older open is at the host (its call has begun and cannot be cancelled) before the newer one is asked.
    await new Promise((resolve) => setTimeout(resolve, 0));
    const second = store.resume("new", { sync: false });
    await Promise.resolve();
    expect(landed).toEqual([]);
    slow.release();
    expect(await Promise.all([first, second])).toEqual([true, true]);
    expect(landed).toEqual(["old", "new"]);
  });

  test("a resume still syncing gives up when a newer open is asked, and never installs its game (#1106 review)", async () => {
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
    // The older resume was superseded before it reached the host: only the newer game lands.
    expect(await Promise.all([older, newer])).toEqual([false, true]);
    expect(landed).toEqual(["start"]);
  });

  test("a deferred resume left behind by a session swap never lands after the new session operation", async () => {
    const landed: string[] = [];
    const sync = deferred();
    setBeforeResume(async () => sync.promise);
    const store = new SessionStore(stubHost(landed));
    const states: string[] = [];
    store.subscribe((state) => states.push(state.status));
    const stale = store.resume("old");
    // A seat (or a replay) takes the session over while the resume is still syncing (`session.ts` swapSessionHost).
    store.supersedeOpens();
    sync.release();
    expect(await stale).toBe(false);
    expect(landed).toEqual([]);
    expect(states).not.toContain("starting");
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
