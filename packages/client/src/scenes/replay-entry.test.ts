import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReplayHost } from "../replay/replay-host.js";
import { AppRouter, setAppRouterForTests } from "../router/app-router.js";
import { TABLE_ROUTE, TITLE_ROUTE, type RouteDef } from "../router/routes.js";
import type { ScreenHost } from "../services/screen-host.js";
import { SCENES } from "./keys.js";
import { introReplay } from "./replay-entry.js";
import { adoptReplayHost } from "./replay-handoff.js";

// The replay session, the transitions and the scene loader reach Phaser and the app session; nothing here uses them.
vi.mock("../replay/replay-mode.js", () => ({ activeReplay: vi.fn(), enterReplay: vi.fn(), leaveReplay: vi.fn() }));
vi.mock("../ui/transitions.js", () => ({ goToScreen: vi.fn() }));
vi.mock("./scene-loader.js", () => ({ sceneLoader: () => null }));

function setup(accepted: boolean) {
  const dispose = vi.fn();
  const leaveAccepted = vi.fn(() => accepted);
  const screen = { alive: () => true, leave: vi.fn(), leaveAccepted } as unknown as ScreenHost;
  return { replay: { dispose } as unknown as ReplayHost, screen, dispose, leaveAccepted };
}

const VERSUS_ROUTE = { ...TITLE_ROUTE, scene: SCENES.replayVersus } as RouteDef;

describe("introReplay hand-off lease", () => {
  let router: AppRouter;
  beforeEach(() => {
    router = new AppRouter(undefined);
    setAppRouterForTests(router);
  });
  afterEach(() => setAppRouterForTests(null));

  it("closes the host once when the source shuts down and the deferred start fails", async () => {
    const s = setup(true);
    expect(await introReplay(s.screen, s.replay, "pastGames")).toBe(true);
    expect(s.dispose).not.toHaveBeenCalled();
    router.startFailed(SCENES.replayVersus);
    router.startFailed(SCENES.replayVersus);
    expect(s.dispose).toHaveBeenCalledTimes(1);
    expect(adoptReplayHost(s.replay)).toBeNull();
  });

  it("ignores the failed start of an unrelated scene", async () => {
    const s = setup(true);
    await introReplay(s.screen, s.replay, "pastGames");
    router.startFailed(SCENES.board);
    expect(s.dispose).not.toHaveBeenCalled();
  });

  it("closes the host when another route commits before the versus screen starts", async () => {
    const s = setup(true);
    await introReplay(s.screen, s.replay, "pastGames");
    router.commit(TABLE_ROUTE);
    expect(s.dispose).toHaveBeenCalledTimes(1);
  });

  it("keeps the host once the scene adopts it, whatever commits later", async () => {
    const s = setup(true);
    await introReplay(s.screen, s.replay, "pastGames");
    router.commit(VERSUS_ROUTE);
    expect(s.dispose).not.toHaveBeenCalled();
    expect(adoptReplayHost(s.replay)).toBe(s.replay);
    router.commit(TABLE_ROUTE);
    router.startFailed(SCENES.replayVersus);
    expect(s.dispose).not.toHaveBeenCalled();
  });

  it("closes an older host that was never adopted when a newer replay is introduced", async () => {
    const first = setup(true);
    const second = setup(true);
    await introReplay(first.screen, first.replay, "pastGames");
    await introReplay(second.screen, second.replay, "pastGames");
    expect(first.dispose).toHaveBeenCalledTimes(1);
    expect(second.dispose).not.toHaveBeenCalled();
    expect(adoptReplayHost(first.replay)).toBeNull();
    expect(adoptReplayHost(second.replay)).toBe(second.replay);
  });
});

describe("introReplay", () => {
  it("hands the replay to the versus screen and keeps it when the change is accepted", async () => {
    const s = setup(true);
    expect(await introReplay(s.screen, s.replay, "pastGames")).toBe(true);
    expect(s.leaveAccepted).toHaveBeenCalledTimes(1);
    expect(s.dispose).not.toHaveBeenCalled();
  });

  it("closes the replay and says so when a competing transition refuses the hand-over", async () => {
    const s = setup(false);
    expect(await introReplay(s.screen, s.replay, "pastGames")).toBe(false);
    expect(s.dispose).toHaveBeenCalledTimes(1);
  });
});
