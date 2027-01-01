import { beforeEach, describe, expect, test, vi } from "vitest";
import type { EngineHost } from "../engine/host.js";
import { SessionStore } from "../store/session-store.js";

/**
 * The tutorial's replay runs several awaited steps on the shared store after its start lands. A newer open (or the asking
 * screen's visit ending) must stop it before the next command and before the guided marks, so it never drives, or labels, the
 * game that replaced it (#1106 review).
 */
const session = { store: null as unknown as SessionStore, guidedRun: false, guidedRunKind: undefined as unknown };
vi.mock("../session.js", () => ({ appSession: () => session }));
vi.mock("./tutorial-config.js", () => ({
  TUTORIAL_CONFIG: { scenarioId: "rhino", difficulty: "standard", players: [], seed: 1 },
  TUTORIAL_SCRIPT: [{ type: "a" }, { type: "b" }, { type: "c" }],
}));
vi.mock("./tutorial-checkpoints.js", () => ({
  tutorialCheckpointFor: () => 3,
  tutorialLessonsDoneBefore: () => ["how-to-win"],
}));
const overrides: (string | null)[] = [];
vi.mock("./guide-store.js", async (original) => ({
  ...(await original<typeof import("./guide-store.js")>()),
  setGuideRunLevelOverride: (level: string | null) => overrides.push(level),
}));

const deferred = () => {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => (release = resolve));
  return { promise, release };
};

const update = { state: { rng: { draws: 0 } }, events: [], version: 0 };
const config = { scenarioId: "rhino", difficulty: "standard", players: [], seed: 1 } as never;
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * A store over a stub host that logs each start; its `dispatch` is replaced (the stub host sends no updates back, so the real one
 * would stay in flight) to log each command, holding the first at the host until `gate` opens.
 */
function storeLogging(log: string[], gate?: Promise<void>): SessionStore {
  const host = {
    subscribe: () => () => undefined,
    start: async () => {
      log.push("start");
      return update;
    },
  } as unknown as EngineHost;
  const store = new SessionStore(host);
  vi.spyOn(store, "dispatch").mockImplementation(async (command) => {
    log.push(command.type);
    if (command.type === ("a" as never)) await gate;
    return true;
  });
  return store;
}

beforeEach(() => {
  session.guidedRun = false;
  session.guidedRunKind = undefined;
  overrides.length = 0;
});

describe("startTutorialGame ownership", () => {
  test("a newer open asked during the replay stops it before its next command and the guided marks", async () => {
    const { startTutorialGame } = await import("./start-tutorial.js");
    const log: string[] = [];
    const gate = deferred();
    session.store = storeLogging(log, gate.promise);
    const tutorial = startTutorialGame({ startAtLesson: "paying-for-cards" });
    await tick();
    expect(log).toEqual(["start", "a"]);
    // A newer game is opened while the tutorial's first command is still at the host.
    const newer = session.store.start(config);
    gate.release();
    expect(await tutorial).toBe(false);
    expect(await newer).toBe(true);
    expect(log).toEqual(["start", "a", "start"]);
    expect(session.guidedRun).toBe(false);
    expect(session.guidedRunKind).toBeUndefined();
    // The run's Full override is taken off again, so the newer game reads the saved level.
    expect(overrides).toEqual(["full", null]);
  });

  test("a newer open aborted as it was asked supersedes nothing: the replay runs to the end", async () => {
    const { startTutorialGame } = await import("./start-tutorial.js");
    const log: string[] = [];
    const gate = deferred();
    session.store = storeLogging(log, gate.promise);
    const tutorial = startTutorialGame({ startAtLesson: "paying-for-cards" });
    await tick();
    const control = new AbortController();
    const abandoned = session.store.start(config, { signal: control.signal });
    control.abort();
    gate.release();
    expect(await tutorial).toBe(true);
    expect(await abandoned).toBe(false);
    expect(log).toEqual(["start", "a", "b", "c"]);
    expect(session.guidedRun).toBe(true);
    expect(overrides).toEqual(["full"]);
  });

  test("the session going to another store stops the replay", async () => {
    const { startTutorialGame } = await import("./start-tutorial.js");
    const log: string[] = [];
    const gate = deferred();
    session.store = storeLogging(log, gate.promise);
    const tutorial = startTutorialGame({ startAtLesson: "paying-for-cards" });
    await tick();
    session.store = storeLogging([]);
    gate.release();
    expect(await tutorial).toBe(false);
    expect(log).toEqual(["start", "a"]);
    expect(session.guidedRun).toBe(false);
  });

  test("a press that was slow to reach the queue gives up when a newer game was opened after it", async () => {
    const { startTutorialGame } = await import("./start-tutorial.js");
    const log: string[] = [];
    session.store = storeLogging(log);
    const tutorial = startTutorialGame();
    // Asked after the press but before the press's dynamic import finished.
    const newer = session.store.start(config);
    expect(await tutorial).toBe(false);
    expect(await newer).toBe(true);
    expect(log).toEqual(["start"]);
    expect(session.guidedRun).toBe(false);
  });

  test("an aborted visit stops the replay and marks nothing", async () => {
    const { startTutorialGame } = await import("./start-tutorial.js");
    const log: string[] = [];
    const gate = deferred();
    session.store = storeLogging(log, gate.promise);
    const control = new AbortController();
    const tutorial = startTutorialGame({ startAtLesson: "paying-for-cards", signal: control.signal });
    await tick();
    control.abort();
    gate.release();
    expect(await tutorial).toBe(false);
    expect(log).toEqual(["start", "a"]);
    expect(session.guidedRun).toBe(false);
  });

  test("a host.start rejection through a real store gives up: false, no guide flags, override restored", async () => {
    const { startTutorialGame } = await import("./start-tutorial.js");
    const host = {
      subscribe: () => () => undefined,
      start: async () => {
        throw new Error("no host");
      },
    } as unknown as EngineHost;
    session.store = new SessionStore(host);
    expect(await startTutorialGame({ startAtLesson: "paying-for-cards" })).toBe(false);
    expect(session.store.state.status).toBe("failed");
    expect(session.guidedRun).toBe(false);
    expect(session.guidedRunKind).toBeUndefined();
    expect(overrides).toEqual(["full", null]);
  });

  test("an uncontested start replays the prefix and marks the run guided", async () => {
    const { startTutorialGame } = await import("./start-tutorial.js");
    const log: string[] = [];
    session.store = storeLogging(log);
    expect(await startTutorialGame({ startAtLesson: "paying-for-cards" })).toBe(true);
    expect(log).toEqual(["start", "a", "b", "c"]);
    expect(session.guidedRun).toBe(true);
    expect(session.guidedRunKind).toEqual({ kind: "tutorial" });
  });

  test("Continue resumes the newest tutorial game, from the lesson it was started at", async () => {
    const { startTutorialGame } = await import("./start-tutorial.js");
    const { guidePrefs, setGuidePrefs } = await import("./guide-store.js");
    const { endTutorialRun, startTutorialRun } = await import("./guide-prefs.js");
    setGuidePrefs(endTutorialRun(startTutorialRun(guidePrefs(), "an-older-game", ["how-to-win"]), "an-older-game"));
    session.store = storeLogging([]);
    const playing = { ...session.store.state, status: "playing" as const, gameId: "this-game" };
    vi.spyOn(session.store, "state", "get").mockReturnValue(playing);
    expect(await startTutorialGame({ startAtLesson: "paying-for-cards" })).toBe(true);
    expect(guidePrefs().tutorial.run).toEqual({
      gameId: "this-game",
      lessonsDone: ["how-to-win"],
      over: false,
    });
  });
});
