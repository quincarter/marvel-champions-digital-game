import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  state: {} as Record<string, unknown>,
  settings: { battleBanter: true, reducedMotion: false },
  stories: 1,
  on: "opening",
  logMarks: vi.fn(() => [0]),
  strip: vi.fn(() => ({ rects: [], parts: [], strip: true, pop: () => {} })),
  bubble: vi.fn((): unknown => null),
}));

vi.mock("../../session.js", () => ({
  appSession: () => ({ store: { state: mocks.state }, settings: mocks.settings, guidedRun: null }),
}));
vi.mock("../../campaign/battle/index.js", () => ({ battleStoryFor: () => Array.from({ length: mocks.stories }) }));
vi.mock("../../platform/banter-memory.js", () => ({ banterMemory: () => undefined }));
vi.mock("../../content/game-deps.js", () => ({ gameDeps: () => ({}) }));
vi.mock("../../ui/story-bubble.js", () => ({ drawStoryStrip: mocks.strip, drawStoryBubble: mocks.bubble }));
vi.mock("../../view/battle-story-model.js", () => ({
  storyLogOf: () => ({}),
  storyUnread: () => true,
  logMarks: mocks.logMarks,
  beatsTold: () => [{ id: "opening", at: 0, beat: { on: { kind: mocks.on } } }],
  wordBeat: () => ({ id: "opening", speaker: null, text: "A line.", note: null, meaning: null }),
  wordingLanguage: () => "en",
}));

const { BoardStoryMount } = await import("./story-mount.js");

const phone = { x: 0, y: 0, width: 375, height: 667 };
const table = (barWidth: number | null) => ({
  viewport: phone,
  smallScreen: true,
  tab: "me",
  handRect: phone,
  playAreaRect: null,
  logRect: barWidth === null ? null : { x: 0, y: 40, width: barWidth, height: 24 },
  keepClear: [],
  cards: () => [],
  covered: () => false,
});
const no = (): boolean => false;

let games = 0;
function mounted() {
  const redraw = vi.fn();
  const mount = new BoardStoryMount({ requestGuideRedraw: redraw } as never, () => null);
  Object.assign(mocks.state, {
    gameId: `game-${++games}`,
    version: 1,
    lastEvents: [],
    config: { seed: 1, campaign: { campaignId: "mts", nodeId: "ebony-maw" } },
    game: { cardPool: {}, outcome: null },
  });
  return { mount, redraw };
}

beforeEach(() => {
  mocks.stories = 1;
  mocks.logMarks.mockClear();
  mocks.strip.mockClear();
});

describe("the board's story mount", () => {
  test("a strip whose bar is gone waits without asking for a redraw, and holds no tip back", () => {
    const { mount, redraw } = mounted();
    mount.observe(mocks.state as never, null);
    mount.draw(table(300));
    expect(mocks.strip).toHaveBeenCalledTimes(1);
    for (const gone of [null, 90]) {
      mount.draw(table(gone));
      for (let frame = 0; frame < 5; frame++) mount.tick(16, no, no, no);
      expect(redraw).not.toHaveBeenCalled();
      expect(mount.wantsSpot).toBe(false);
    }
    // A narrower bar than a new strip needs still takes the one that was up.
    mount.draw(table(180));
    expect(mocks.strip).toHaveBeenCalledTimes(2);
    expect(mocks.bubble).not.toHaveBeenCalled();
    expect(mount.wantsSpot).toBe(true);
  });

  test("the mission card takes an opening line once, and never a later beat", () => {
    const { mount } = mounted();
    mount.observe(mocks.state as never, null);
    expect(mount.takeOpening()?.()?.text).toBe("A line.");
    expect(mount.wantsSpot, "the bubble has nothing left to say").toBe(false);
    expect(mount.takeOpening()).toBeNull();

    mocks.on = "sideSchemeDefeated";
    const later = mounted().mount;
    later.observe(mocks.state as never, null);
    expect(later.takeOpening()).toBeNull();
    expect(later.wantsSpot).toBe(true);
    mocks.on = "opening";
  });

  test("a battle with no story never has its log read", () => {
    const { mount } = mounted();
    mocks.stories = 0;
    mount.observe(mocks.state as never, null);
    expect(mocks.logMarks).not.toHaveBeenCalled();
  });
});
