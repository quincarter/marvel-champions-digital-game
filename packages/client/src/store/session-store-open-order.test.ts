import { describe, expect, test } from "vitest";
import type { EngineHost } from "../engine/host.js";
import { SessionStore } from "./session-store.js";

/**
 * The host swaps its one session when a call completes and a begun call cannot be cancelled, so the store opens games one at a time
 * in the order asked: a slow, older resume can never land after (and replace) a newer game, and an open whose visit ended before it
 * began does nothing.
 */
function stubHost(landed: string[], gates: Map<string, Promise<void>>): EngineHost {
  const update = { state: { rng: { draws: 0 } }, events: [], version: 0 };
  return {
    subscribe: () => () => undefined,
    resume: async (gameId: string) => {
      await gates.get(gameId);
      landed.push(gameId);
      return update;
    },
    start: async () => update,
  } as unknown as EngineHost;
}

describe("SessionStore opens", () => {
  test("a slow older resume lands before the newer game, never after it", async () => {
    const landed: string[] = [];
    let release!: () => void;
    const slow = new Promise<void>((resolve) => (release = resolve));
    const store = new SessionStore(stubHost(landed, new Map([["old", slow]])));
    const first = store.resume("old", { sync: false });
    const second = store.resume("new", { sync: false });
    // The newer game's open waits for the older one: nothing has landed while the old one is still out.
    await Promise.resolve();
    expect(landed).toEqual([]);
    release();
    await Promise.all([first, second]);
    expect(landed).toEqual(["old", "new"]);
  });

  test("an open whose visit ended before it began does nothing", async () => {
    const landed: string[] = [];
    let release!: () => void;
    const slow = new Promise<void>((resolve) => (release = resolve));
    const store = new SessionStore(stubHost(landed, new Map([["old", slow]])));
    const first = store.resume("old", { sync: false });
    const control = new AbortController();
    const queued = store.resume("late", { sync: false, signal: control.signal });
    control.abort();
    release();
    await Promise.all([first, queued]);
    expect(landed).toEqual(["old"]);
  });
});
