import { describe, expect, test } from "vitest";
import type { EngineHost } from "../engine/host.js";
import { SessionStore } from "./session-store.js";

/**
 * A command in flight when another game is entered answers late: its rejection, failure or success must write nothing onto the
 * game that replaced it (status, error, inFlight and commandTrail all stay as that game had them).
 */
type Answer =
  | { readonly ok: true; readonly update: unknown }
  | { readonly ok: false; readonly error: { message: string } };

function hostWithDeferredDispatch() {
  const update = { state: { rng: { draws: 0 } }, events: [], version: 0 };
  let answer!: (value: Answer) => void;
  let fail!: (cause: Error) => void;
  const pending = new Promise<Answer>((resolve, reject) => {
    answer = resolve;
    fail = reject;
  });
  const host = {
    subscribe: () => () => undefined,
    start: async () => update,
    dispatch: () => pending,
  } as unknown as EngineHost;
  return { host, answer, fail };
}

const config = { scenarioId: "rhino", difficulty: "standard", players: [], seed: 1 } as never;
const command = { type: "pass", playerId: "p1" } as never;
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

async function replaced(late: (h: ReturnType<typeof hostWithDeferredDispatch>) => void) {
  const h = hostWithDeferredDispatch();
  const store = new SessionStore(h.host);
  await store.start(config);
  const old = store.dispatch(command);
  await tick();
  expect(store.state.inFlight).toBe(true);
  await store.start(config);
  const before = store.state;
  expect(before.status).toBe("playing");
  late(h);
  const result = await old;
  await tick();
  return { store, before, result };
}

describe("SessionStore dispatch superseded by a newer game", () => {
  test("an old dispatch that rejects after the replacement game is playing leaves that game's whole state unchanged", async () => {
    const { store, before, result } = await replaced((h) => h.answer({ ok: false, error: { message: "refused" } }));
    expect(result).toBe(false);
    expect(store.state).toBe(before);
    expect(store.state.error).toBeNull();
    expect(store.state.inFlight).toBe(false);
    expect(store.state.commandTrail).toEqual([]);
  });

  test("an old dispatch that throws after the replacement game is playing does not mark it failed", async () => {
    const { store, before, result } = await replaced((h) => h.fail(new Error("worker died")));
    expect(result).toBe(false);
    expect(store.state).toBe(before);
    expect(store.state.status).toBe("playing");
  });

  test("an old dispatch that succeeds late appends nothing to the replacement game's trail", async () => {
    const { store, before, result } = await replaced((h) =>
      h.answer({ ok: true, update: { state: { rng: { draws: 1 } }, events: [], version: 1 } }),
    );
    expect(result).toBe(false);
    expect(store.state).toBe(before);
    expect(store.state.commandTrail).toEqual([]);
    expect(store.state.version).toBe(before.version);
  });
});
