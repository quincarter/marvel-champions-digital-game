import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  state: {} as Record<string, unknown>,
  settings: { battleBanter: true, reducedMotion: false },
  stories: 1,
  on: "opening",
  logMarks: vi.fn(() => [0]),
  strip: vi.fn(() => ({ rects: [], parts: [], strip: true, pop: () => {} })),
  bubble: vi.fn((): unknown => null),
  face: vi.fn(() => ({ rects: [], parts: [], pop: () => {} })),
  side: null as null | "hero" | "villain",
  remark: null as null | { id: string },
  dismiss: vi.fn(),
  sound: vi.fn(),
  loose: true,
}));

vi.mock("../../session.js", () => ({
  appSession: () => ({
    store: { state: mocks.state },
    settings: mocks.settings,
    guidedRun: null,
    music: { playAnimationSound: mocks.sound },
  }),
}));
vi.mock("../../campaign/battle/index.js", () => ({ battleStoryFor: () => Array.from({ length: mocks.stories }) }));
vi.mock("../../platform/banter-memory.js", () => ({ banterMemory: () => undefined }));
vi.mock("../../content/game-deps.js", () => ({ gameDeps: () => ({}) }));
vi.mock("../../view/battle-reactions-model.js", () => ({
  Reactions: class {
    busy = false;
    elapsed = 0;
    place = { shapeOn: () => null, spotOn: () => null, decide() {}, keep() {}, forget() {} };
    lineFor = () => mocks.remark;
    dismiss = mocks.dismiss;
    observe() {}
    tick() {}
  },
}));
vi.mock("../../ui/story-bubble.js", () => ({
  drawStoryStrip: mocks.strip,
  drawStoryBubble: mocks.bubble,
  drawFaceBubble: mocks.face,
}));
vi.mock("../../ui/story-talk.js", () => ({ drawPhoneTalk: mocks.strip, TALK_HEIGHT: 48 }));
vi.mock("../../view/battle-story-model.js", () => ({
  storyLogOf: () => ({}),
  storyUnread: () => true,
  talkSideOf: () => mocks.side,
  logMarks: mocks.logMarks,
  beatsTold: () => [{ id: "opening", at: 0, beat: { on: { kind: mocks.on } } }],
  wordBeat: () => ({ id: "opening", speaker: null, text: "A line.", note: null, meaning: null }),
  wordingLanguage: () => "en",
}));

vi.mock("../../table-layouts/board-layout.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../table-layouts/board-layout.js")>();
  return {
    ...real,
    boardLayout: (...args: Parameters<typeof real.boardLayout>) => ({
      ...real.boardLayout(...args),
      looseCards: mocks.loose,
    }),
  };
});

import type { Rect } from "../../view/layout.js";

const { BoardStoryMount } = await import("./story-mount.js");

const phone = { x: 0, y: 0, width: 375, height: 667 };
const table = (barWidth: number | null) => ({
  viewport: phone,
  smallScreen: true,
  tab: "me",
  handRect: phone,
  playAreaRect: null,
  logRect: barWidth === null ? null : { x: 0, y: 40, width: barWidth, height: 24 },
  talk: null as Rect | null,
  barRect: null as Rect | null,
  menuRect: null as Rect | null,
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
  mocks.face.mockClear();
  mocks.dismiss.mockClear();
  mocks.remark = null;
  mocks.side = null;
  mocks.sound.mockClear();
  mocks.loose = true;
  mocks.settings.reducedMotion = false;
});

describe("a remark over the faces opening", () => {
  const talk = { x: 0, y: 40, width: 375, height: 60 };
  const drawn = (times = 1) => {
    const { mount } = mounted();
    mocks.remark = { id: "reaction:1" };
    mocks.side = "hero";
    for (let i = 0; i < times; i++) mount.draw({ ...table(null), talk });
    return mount;
  };

  test("is heard once, not on a redraw", () => {
    drawn(3);
    expect(mocks.sound.mock.calls).toEqual([["bubble-pop"]]);
  });

  test("is heard again when it is taken back and told again", () => {
    const mount = drawn();
    const remark = mocks.remark;
    mocks.remark = null;
    mount.draw(table(null));
    mocks.remark = remark;
    mount.draw({ ...table(null), talk });
    expect(mocks.sound).toHaveBeenCalledTimes(2);
  });

  test("is silent under reduced motion", () => {
    mocks.settings.reducedMotion = true;
    drawn();
    expect(mocks.sound).not.toHaveBeenCalled();
  });

  test("is silent on Classic", () => {
    mocks.loose = false;
    drawn();
    expect(mocks.sound).not.toHaveBeenCalled();
  });
});

describe("a story line on a phone's loose-card table", () => {
  const faces = { x: 0, y: 40, width: 375, height: 80 };

  test("is said over the faces where the table shows them, with a press that opens it", () => {
    const { mount } = mounted();
    mocks.side = "villain";
    mount.observe(mocks.state as never, null);
    mount.draw({ ...table(300), talk: faces });
    expect(mocks.strip).not.toHaveBeenCalled();
    expect(mocks.face).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ spot: faces, side: "villain", onOpen: expect.any(Function) }),
    );
  });

  test("runs across the title bar, short of the menu button, where the table has no faces", () => {
    const { mount } = mounted();
    mocks.side = "villain";
    mount.observe(mocks.state as never, null);
    mount.draw({ ...table(300), menuRect: { x: 327, y: 5, width: 40, height: 44 } });
    expect(mocks.face).not.toHaveBeenCalled();
    expect(mocks.strip).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ rect: expect.objectContaining({ x: 6, width: 315 }) }),
    );
  });

  test("takes the bar, never the table, with no log line to stand in", () => {
    const { mount } = mounted();
    mount.observe(mocks.state as never, null);
    mount.draw({ ...table(null), barRect: { x: 0, y: 0, width: 300, height: 44 } });
    expect(mocks.bubble).not.toHaveBeenCalled();
    expect(mocks.strip).toHaveBeenCalledTimes(1);
  });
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

  test("a remark with no log line to stand in is said over the face, else across the title bar, else not at all", () => {
    const { mount } = mounted();
    mocks.stories = 0;
    mocks.remark = { id: "reaction:1", speaker: null, face: null, note: null } as never;
    const spot = { x: 130, y: 60, width: 230, height: 90 };
    const bar = { x: 40, y: 0, width: 250, height: 30 };
    const narrow = { ...table(90), talk: spot, barRect: bar };

    mocks.side = "villain";
    mount.observe(mocks.state as never, null);
    mount.draw(narrow);
    expect(mount.remarkOnBar(spot), "over the face the bar stays free").toBe(false);
    expect(mount.remarkOnBar(null)).toBe(true);
    expect(mocks.face).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ spot, side: "villain" }));
    // A teammate has no face here.
    mocks.side = null;
    mount.draw(narrow);
    expect(mount.remarkOnBar(spot)).toBe(true);
    expect(mocks.face).toHaveBeenCalledTimes(1);
    expect(mocks.strip).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ rect: bar }));
    expect(mocks.strip.mock.lastCall, "it takes no press").not.toHaveProperty("1.onOpen");
    expect(mocks.dismiss).not.toHaveBeenCalled();
    mount.draw({ ...narrow, barRect: null });
    expect(mocks.dismiss).toHaveBeenCalledTimes(1);
  });

  test("a battle with no story never has its log read", () => {
    const { mount } = mounted();
    mocks.stories = 0;
    mount.observe(mocks.state as never, null);
    expect(mocks.logMarks).not.toHaveBeenCalled();
  });
});
