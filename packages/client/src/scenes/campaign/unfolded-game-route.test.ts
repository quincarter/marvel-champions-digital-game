// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import { setArtLanguage } from "../../art/art-source.js";
import { routeUnfoldedGame } from "./unfolded-game-route.js";

const store = {
  listSaves: vi.fn(),
  resume: vi.fn(),
  state: { status: "ready", game: { outcome: "won" } } as Record<string, unknown>,
};
const requestScreen = vi.fn(() => true);
vi.mock("../../session.js", () => ({ appSession: () => ({ store }) }));
vi.mock("../../ui/transitions.js", () => ({
  requestScreenAsync: async (...args: unknown[]) => (requestScreen as (...a: unknown[]) => boolean)(...args),
}));
vi.mock("../../campaign/unfolded-game.js", () => ({
  unfoldedGameOf: (_record: unknown, saves: unknown[]) => saves[0] ?? null,
}));

const record = { id: "run", attempt: {} } as never;
const scene = { sys: { isActive: () => true } } as unknown as Phaser.Scene;
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
};

beforeEach(() => {
  store.listSaves.mockReset();
  store.resume.mockReset();
  store.state = { status: "ready", game: { outcome: "won" } };
  requestScreen.mockReset().mockReturnValue(true);
});

describe("routeUnfoldedGame under a visit guard", () => {
  it("does not resume the game when the visit ended while the saves were loading", async () => {
    let alive = true;
    const saves = deferred<unknown[]>();
    store.listSaves.mockReturnValueOnce(saves.promise);
    const routed = routeUnfoldedGame(scene, record, {
      alive: () => alive,
      navigate: async (go) => (await go()) !== false,
    });
    alive = false;
    saves.resolve([{ id: "g" }]);
    expect(await routed).toEqual({ kind: "routed" });
    expect(store.resume).not.toHaveBeenCalled();
    expect(requestScreen).not.toHaveBeenCalled();
  });

  it("does not navigate to Aftermath when the visit ended while the game was resuming", async () => {
    let alive = true;
    store.listSaves.mockResolvedValueOnce([{ id: "g" }]);
    const resumed = deferred<void>();
    store.resume.mockReturnValueOnce(resumed.promise);
    const navigate = vi.fn(async (go: () => boolean | void | Promise<boolean | void>) => (await go()) !== false);
    const routed = routeUnfoldedGame(scene, record, { alive: () => alive, navigate });
    await vi.waitFor(() => expect(store.resume).toHaveBeenCalled());
    // The player went Back and reopened another run meanwhile.
    alive = false;
    resumed.resolve();
    expect(await routed).toEqual({ kind: "routed" });
    expect(navigate).not.toHaveBeenCalled();
    expect(requestScreen).not.toHaveBeenCalled();
  });

  it("a resume superseded while the visit stays open is refused, never routed to Aftermath on another game (#1106 review)", async () => {
    store.listSaves.mockResolvedValueOnce([{ id: "g" }]);
    // A newer open took the session first: another request's finished game is on it, and this resume opened nothing.
    store.resume.mockResolvedValueOnce(false);
    const navigate = vi.fn(async (go: () => boolean | void | Promise<boolean | void>) => (await go()) !== false);
    expect(await routeUnfoldedGame(scene, record, { alive: () => true, navigate })).toMatchObject({
      kind: "refused",
      gameId: "g",
    });
    expect(navigate).not.toHaveBeenCalled();
    expect(requestScreen).not.toHaveBeenCalled();
  });
  it("words a refusal in the player's language, never an English literal (#1106 review)", async () => {
    vi.stubGlobal("__CARD_LANGS__", "en,es");
    setArtLanguage("es");
    try {
      store.listSaves.mockResolvedValue([{ id: "g" }]);
      store.resume.mockResolvedValueOnce(false);
      expect(await routeUnfoldedGame(scene, record, { alive: () => true, navigate: async () => true })).toMatchObject({
        kind: "refused",
        error: "antes se abrió otra partida",
      });
      store.resume.mockResolvedValueOnce(true);
      expect(await routeUnfoldedGame(scene, record, { alive: () => true, navigate: async () => false })).toMatchObject({
        kind: "refused",
        error: "la pantalla de resultados no se abrió",
      });
    } finally {
      setArtLanguage("en");
      vi.unstubAllGlobals();
    }
  });

  it("goes to Aftermath through the guard's hand-over, and a refusal is its own result, not 'none'", async () => {
    store.listSaves.mockResolvedValue([{ id: "g" }]);
    store.resume.mockResolvedValue(true);
    const accepting = vi.fn(async (go: () => boolean | void | Promise<boolean | void>) => (await go()) !== false);
    expect(await routeUnfoldedGame(scene, record, { alive: () => true, navigate: accepting })).toEqual({
      kind: "routed",
    });
    expect(requestScreen).toHaveBeenCalledOnce();
    expect(await routeUnfoldedGame(scene, record, { alive: () => true, navigate: async () => false })).toMatchObject({
      kind: "refused",
      gameId: "g",
    });
  });

  it("without a guard it behaves as before: the scene being active is the visit", async () => {
    store.listSaves.mockResolvedValue([{ id: "g" }]);
    store.resume.mockResolvedValue(true);
    expect(await routeUnfoldedGame(scene, record)).toEqual({ kind: "routed" });
    expect(requestScreen).toHaveBeenCalledOnce();
  });

  it("none, routed and refused are three different results: no game is none, a refused hand-over keeps the finished game and a retry routes it", async () => {
    store.listSaves.mockResolvedValue([]);
    expect(await routeUnfoldedGame(scene, record, { alive: () => true, navigate: async () => true })).toEqual({
      kind: "none",
    });
    expect(await routeUnfoldedGame(scene, { id: "run" } as never)).toEqual({ kind: "none" });
    store.listSaves.mockResolvedValue([{ id: "g" }]);
    store.resume.mockResolvedValue(true);
    let accept = false;
    const guard = {
      alive: () => true,
      navigate: async (go: () => boolean | void | Promise<boolean | void>) => accept && (await go()) !== false,
    };
    const refused = await routeUnfoldedGame(scene, record, guard);
    expect(refused).toMatchObject({ kind: "refused", gameId: "g" });
    // The finished game is still the one recovered; nothing new was started.
    accept = true;
    expect(await routeUnfoldedGame(scene, record, guard)).toEqual({ kind: "routed" });
    expect(store.resume).toHaveBeenCalledTimes(2);
    expect(store.resume.mock.calls.every((call) => call[0] === "g")).toBe(true);
  });
});
