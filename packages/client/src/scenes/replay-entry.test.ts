import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReplayHost } from "../replay/replay-host.js";
import { AppRouter, setAppRouterForTests } from "../router/app-router.js";
import { TABLE_ROUTE, TITLE_ROUTE, type RouteDef } from "../router/routes.js";
import type { ScreenHost } from "../services/screen-host.js";
import { SCENES } from "./keys.js";
import { introReplay } from "./replay-entry.js";
import { ADOPT_DEADLINE_MS, adoptReplayHost } from "./replay-handoff.js";

// The replay session, the transitions and the scene loader reach Phaser and the app session; nothing here uses them.
vi.mock("../replay/replay-mode.js", () => ({ activeReplay: vi.fn(), enterReplay: vi.fn(), leaveReplay: vi.fn() }));
vi.mock("../ui/transitions.js", () => ({ goToScreen: vi.fn() }));
vi.mock("./scene-loader.js", () => ({ sceneLoader: () => null }));

function setup(accepted: boolean) {
  const dispose = vi.fn();
  const leaveAccepted = vi.fn((_key: string, _data?: object) => accepted);
  const ends: (() => void)[] = [];
  const screen = {
    alive: () => true,
    leave: vi.fn(),
    leaveAccepted,
    onEnd: (fn: () => void) => void ends.push(fn),
  } as unknown as ScreenHost;
  return {
    replay: { dispose } as unknown as ReplayHost,
    screen,
    dispose,
    leaveAccepted,
    /** The hand-off object the request passed with its change, by reference. */
    handoff: (): object => leaveAccepted.mock.calls[0]![1]!,
    /** The source's visit ends. */
    end: (): void => ends.splice(0).forEach((fn) => fn()),
  };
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
    s.end();
    router.startFailed(SCENES.replayVersus, s.handoff());
    router.startFailed(SCENES.replayVersus, s.handoff());
    expect(s.dispose).toHaveBeenCalledTimes(1);
    expect(adoptReplayHost(s.replay)).toBeNull();
  });

  it("ignores the failed start of an unrelated scene", async () => {
    const s = setup(true);
    await introReplay(s.screen, s.replay, "pastGames");
    router.startFailed(SCENES.board, s.handoff());
    // Nor a failed start of the versus screen that carried another request's hand-off.
    router.startFailed(SCENES.replayVersus, {});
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
    router.commit(VERSUS_ROUTE, "start", s.handoff());
    expect(s.dispose).not.toHaveBeenCalled();
    expect(adoptReplayHost(s.replay)).toBe(s.replay);
    router.commit(TABLE_ROUTE);
    router.startFailed(SCENES.replayVersus, s.handoff());
    expect(s.dispose).not.toHaveBeenCalled();
  });

  it("an older accepted request keeps its host until the newer request's start commits, which closes it", async () => {
    const first = setup(true);
    const second = setup(true);
    await introReplay(first.screen, first.replay, "pastGames");
    await introReplay(second.screen, second.replay, "pastGames");
    expect(first.dispose).not.toHaveBeenCalled();
    router.commit(VERSUS_ROUTE, "start", second.handoff());
    expect(first.dispose).toHaveBeenCalledTimes(1);
    expect(second.dispose).not.toHaveBeenCalled();
    expect(adoptReplayHost(first.replay)).toBeNull();
    expect(adoptReplayHost(second.replay)).toBe(second.replay);
  });

  it("a competing request refused during an accepted fade never closes the accepted replay", async () => {
    const accepted = setup(true);
    const refused = setup(false);
    expect(await introReplay(accepted.screen, accepted.replay, "pastGames")).toBe(true);
    // B asks while A's fade runs: refused, and only B's host is closed.
    expect(await introReplay(refused.screen, refused.replay, "pastGames")).toBe(false);
    expect(refused.dispose).toHaveBeenCalledTimes(1);
    expect(accepted.dispose).not.toHaveBeenCalled();
    // A's fade ends: its start commits and the versus screen adopts its host.
    router.commit(VERSUS_ROUTE, "start", accepted.handoff());
    expect(adoptReplayHost(accepted.replay)).toBe(accepted.replay);
    expect(accepted.dispose).not.toHaveBeenCalled();
  });
  it("a late failure of a replaced request's start never closes the newer request's host", async () => {
    const first = setup(true);
    const second = setup(true);
    await introReplay(first.screen, first.replay, "pastGames");
    await introReplay(second.screen, second.replay, "pastGames");
    // A's deferred start fails only now, after B took its place.
    router.startFailed(SCENES.replayVersus, first.handoff());
    expect(second.dispose).not.toHaveBeenCalled();
    router.commit(VERSUS_ROUTE, "start", second.handoff());
    expect(adoptReplayHost(second.replay)).toBe(second.replay);
    expect(second.dispose).not.toHaveBeenCalled();
  });

  it("a start of the versus screen with another request's hand-off closes this one", async () => {
    const s = setup(true);
    await introReplay(s.screen, s.replay, "pastGames");
    router.commit(VERSUS_ROUTE, "start", {});
    expect(s.dispose).toHaveBeenCalledTimes(1);
  });

  describe("with the clock", () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it("closes the host once when the source is stopped during the fade and nothing ever starts", async () => {
      const s = setup(true);
      expect(await introReplay(s.screen, s.replay, "pastGames")).toBe(true);
      // No route commits, no start is queued and none fails: the source's visit just ends.
      s.end();
      await vi.advanceTimersByTimeAsync(1);
      expect(s.dispose).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(ADOPT_DEADLINE_MS);
      expect(s.dispose).toHaveBeenCalledTimes(1);
      expect(adoptReplayHost(s.replay)).toBeNull();
    });

    it("keeps the host when the source ends in the same step its start commits", async () => {
      const s = setup(true);
      await introReplay(s.screen, s.replay, "pastGames");
      s.end();
      router.commit(VERSUS_ROUTE, "start", s.handoff());
      await vi.advanceTimersByTimeAsync(1);
      expect(s.dispose).not.toHaveBeenCalled();
      expect(adoptReplayHost(s.replay)).toBe(s.replay);
    });

    it("closes the host when the scene started but never adopted it by the deadline", async () => {
      const s = setup(true);
      await introReplay(s.screen, s.replay, "pastGames");
      router.commit(VERSUS_ROUTE, "start", s.handoff());
      await vi.advanceTimersByTimeAsync(ADOPT_DEADLINE_MS);
      expect(s.dispose).toHaveBeenCalledTimes(1);
      expect(adoptReplayHost(s.replay)).toBeNull();
    });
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
