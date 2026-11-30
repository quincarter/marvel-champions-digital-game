// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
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
    expect(await routed).toBe(true);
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
    expect(await routed).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
    expect(requestScreen).not.toHaveBeenCalled();
  });

  it("goes to Aftermath through the guard's hand-over, and carries on when it is refused", async () => {
    store.listSaves.mockResolvedValue([{ id: "g" }]);
    store.resume.mockResolvedValue(undefined);
    const accepting = vi.fn(async (go: () => boolean | void | Promise<boolean | void>) => (await go()) !== false);
    expect(await routeUnfoldedGame(scene, record, { alive: () => true, navigate: accepting })).toBe(true);
    expect(requestScreen).toHaveBeenCalledOnce();
    expect(await routeUnfoldedGame(scene, record, { alive: () => true, navigate: async () => false })).toBe(false);
  });

  it("without a guard it behaves as before: the scene being active is the visit", async () => {
    store.listSaves.mockResolvedValue([{ id: "g" }]);
    store.resume.mockResolvedValue(undefined);
    expect(await routeUnfoldedGame(scene, record)).toBe(true);
    expect(requestScreen).toHaveBeenCalledOnce();
  });

  it("runs two resumes one after the other, and drops the second if its visit ended while it waited", async () => {
    store.listSaves.mockResolvedValue([{ id: "g" }]);
    const first = deferred<void>();
    store.resume.mockReturnValueOnce(first.promise).mockResolvedValue(undefined);
    let secondAlive = true;
    const a = routeUnfoldedGame(scene, record, { alive: () => true, navigate: async (go) => (await go()) !== false });
    const b = routeUnfoldedGame(scene, record, {
      alive: () => secondAlive,
      navigate: async (go) => (await go()) !== false,
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(store.resume).toHaveBeenCalledTimes(1);
    secondAlive = false;
    first.resolve();
    await Promise.all([a, b]);
    expect(store.resume).toHaveBeenCalledTimes(1);
    expect(requestScreen).toHaveBeenCalledTimes(1);
  });
});
