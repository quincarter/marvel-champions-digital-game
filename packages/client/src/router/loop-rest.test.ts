import { afterEach, describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import { SCENES } from "../scenes/keys.js";
import { mayRest, sceneBusy, setPageRouteUp } from "./loop-rest.js";
import { loopSleepWanted } from "./loop-sleep-wiring.js";

const waiting = vi.hoisted(() => ({ labels: 0 }));
vi.mock("../ui/lazy-text.js", () => ({ labelsWaitingForPaint: () => waiting.labels }));

interface FakeScene {
  sys: { settings: { key: string } };
  tweens: { getTweens(): unknown[] };
  time: { _active: unknown[]; _pendingInsertion: unknown[] };
  load: { isLoading(): boolean };
  cameras: {
    cameras: {
      fadeEffect: { isRunning: boolean };
      shakeEffect: { isRunning: boolean };
      flashEffect: { isRunning: boolean };
    }[];
  };
  keepsLoopAwake?: boolean;
}

function scene(
  key: string,
  patch: Partial<{ tweens: number; timers: number; loading: boolean; fade: boolean; keeps: boolean }> = {},
): FakeScene {
  return {
    sys: { settings: { key } },
    tweens: { getTweens: () => Array.from({ length: patch.tweens ?? 0 }) },
    time: { _active: Array.from({ length: patch.timers ?? 0 }), _pendingInsertion: [] },
    load: { isLoading: () => patch.loading ?? false },
    cameras: {
      cameras: [
        {
          fadeEffect: { isRunning: patch.fade ?? false },
          shakeEffect: { isRunning: false },
          flashEffect: { isRunning: false },
        },
      ],
    },
    ...(patch.keeps ? { keepsLoopAwake: true } : {}),
  };
}

const gameWith = (...scenes: FakeScene[]): Phaser.Game =>
  ({ scene: { getScenes: () => scenes } }) as unknown as Phaser.Game;

afterEach(() => {
  setPageRouteUp(false);
  waiting.labels = 0;
  vi.unstubAllGlobals();
});

describe("sceneBusy", () => {
  it("is false for a scene with nothing in flight", () => {
    expect(sceneBusy(scene(SCENES.decks) as unknown as Phaser.Scene)).toBe(false);
  });

  it.each([
    ["a tween", { tweens: 1 }],
    ["a pending timer", { timers: 1 }],
    ["a load", { loading: true }],
    ["a camera fade", { fade: true }],
  ])("is true with %s", (_name, patch) => {
    expect(sceneBusy(scene(SCENES.decks, patch) as unknown as Phaser.Scene)).toBe(true);
  });
});

describe("mayRest", () => {
  const panel = (): FakeScene => scene(SCENES.decks);
  const chrome = (): FakeScene[] => [scene(SCENES.themeButton), scene(SCENES.music), scene(SCENES.reportButton)];

  it("rests on a routed panel screen with only quiet chrome up", () => {
    expect(mayRest(gameWith(panel(), ...chrome()))).toBe(true);
  });

  it("rests on a Lit page route with only quiet chrome up, and still not under an overlay or with a busy chrome scene", () => {
    setPageRouteUp(true);
    expect(mayRest(gameWith(scene(SCENES.boot), ...chrome()))).toBe(true);
    expect(mayRest(gameWith(scene(SCENES.settings), ...chrome()))).toBe(false);
    expect(mayRest(gameWith(scene(SCENES.padToast), ...chrome()))).toBe(false);
  });

  it("never rests with no screen up (Boot's first frames) or on a table route", () => {
    expect(mayRest(gameWith(scene(SCENES.boot), ...chrome()))).toBe(false);
    for (const key of [SCENES.board, SCENES.setupDeal, SCENES.scenarioIntro])
      expect(mayRest(gameWith(scene(key), ...chrome())), key).toBe(false);
  });

  it("never rests under an overlay, which Phaser still draws", () => {
    for (const key of [SCENES.settings, SCENES.pause, SCENES.inspect])
      expect(mayRest(gameWith(panel(), scene(key), ...chrome())), key).toBe(false);
  });

  it("never rests while a screen or chrome scene is animating, loading or on a timer", () => {
    expect(mayRest(gameWith(scene(SCENES.decks, { tweens: 1 }), ...chrome()))).toBe(false);
    expect(mayRest(gameWith(panel(), scene(SCENES.themeButton, { timers: 1 })))).toBe(false);
  });

  it("never rests while a toast that animates in update() is up", () => {
    for (const key of [SCENES.padToast, SCENES.roomToast, SCENES.backfillToast])
      expect(mayRest(gameWith(panel(), scene(key), ...chrome())), key).toBe(false);
    expect(mayRest(gameWith(panel(), scene(SCENES.achievementToast, { keeps: true }), ...chrome()))).toBe(false);
    // The achievement popup is launched all the time; hidden, it does not hold the loop.
    expect(mayRest(gameWith(panel(), scene(SCENES.achievementToast), ...chrome()))).toBe(true);
  });

  it("never rests while a label waits on the text worker", () => {
    waiting.labels = 2;
    expect(mayRest(gameWith(panel(), ...chrome()))).toBe(false);
  });

  it("never rests with a controller connected, and rests again when it is gone", () => {
    vi.stubGlobal("navigator", { getGamepads: () => [null, {}] });
    expect(mayRest(gameWith(panel(), ...chrome()))).toBe(false);
    vi.stubGlobal("navigator", { getGamepads: () => [null, null] });
    expect(mayRest(gameWith(panel(), ...chrome()))).toBe(true);
  });
});

describe("loopSleepWanted", () => {
  it("is on by default, in the e2e build too, and off only for ?loopsleep=off", () => {
    expect(loopSleepWanted("")).toBe(true);
    expect(loopSleepWanted("?unlock=all")).toBe(true);
    expect(loopSleepWanted("?loopsleep=on")).toBe(true);
    expect(loopSleepWanted("?lang=es&loopsleep=off")).toBe(false);
  });
});
