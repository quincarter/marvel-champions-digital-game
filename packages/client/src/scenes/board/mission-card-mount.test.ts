import type { PlayerId } from "@mc/engine";
import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  state: {} as Record<string, unknown>,
  settings: { missionCard: true, reducedMotion: false },
  guidedRun: null as object | null,
  points: [{ id: "a" }] as object[],
  unread: true,
  seats: ["me"] as string[],
}));

vi.mock("../../session.js", () => ({
  appSession: () => ({ store: { state: mocks.state }, settings: mocks.settings, guidedRun: mocks.guidedRun }),
}));
vi.mock("../../components/mission-card/mc-mission-card/mc-mission-card.js", () => ({}));
vi.mock("../../dom/control-glyphs.js", () => ({ ControlGlyphs: class {} }));
vi.mock("../../dom/element-region.js", () => ({ mountElement: vi.fn() }));
vi.mock("../../dom/dom-region.js", () => ({ renderNow: vi.fn() }));
vi.mock("../../dom/dom-ring.js", () => ({ domFocusRing: vi.fn() }));
vi.mock("../../ui/press-shield.js", () => ({ addPressShield: vi.fn() }));
vi.mock("../../ui/widgets.js", () => ({ paintPanel: vi.fn() }));
vi.mock("../mission-guide/page-model.js", () => ({
  missionDifferencesIn: () => mocks.points,
  missionTitleOf: () => "",
}));
vi.mock("../mission-guide/running-game.js", () => ({ missionGuideNow: () => ({}), runningScenario: () => null }));
vi.mock("./story-mount.js", () => ({
  gameKeyOf: (state: { gameId: string }) => state.gameId,
  BoardStoryMount: { unread: () => mocks.unread },
}));

const { BoardMissionCard } = await import("./mission-card-mount.js");

const takeOpening = vi.fn(() => null);
const redraw = vi.fn();
const openGuide = vi.fn();
const onOpen = vi.fn();
const yes = (): boolean => true;
const mounted = () =>
  new BoardMissionCard({ events: { once: () => {} } } as never, {
    story: () => ({ takeOpening }) as never,
    redraw,
    hoverRect: () => null,
    openGuide,
    inspect: () => {},
    onOpen,
    seats: () => mocks.seats as PlayerId[],
  });

let games = 0;
beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(mocks, { settings: { missionCard: true, reducedMotion: false }, guidedRun: null, unread: true });
  mocks.points = [{ id: "a" }];
  Object.assign(mocks.state, {
    gameId: `game-${++games}`,
    version: 3,
    commandTrail: [],
    config: { campaign: { campaignId: "mts", nodeId: "ebony-maw" } },
    game: { step: { phase: "player" }, outcome: null },
  });
});

describe("the board's mission card", () => {
  test("waits for the setup and a clear table, then opens once a game and takes the first line", () => {
    const card = mounted();
    Object.assign(mocks.state, { game: { step: { phase: "setup" }, outcome: null } });
    card.tryOpen(yes);
    expect(card.open).toBe(false);
    expect(card.pending, "the story waits for it").toBe(true);
    Object.assign(mocks.state, { game: { step: { phase: "player" }, outcome: null } });
    card.tryOpen(() => false);
    expect(card.open).toBe(false);
    card.tryOpen(yes);
    expect(card.open).toBe(true);
    expect(takeOpening).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(card.pending).toBe(false);
    expect(card.close()).toBe(true);
    card.tryOpen(yes);
    // Nor on the next Board of the same game.
    mounted().tryOpen(yes);
    expect(card.open).toBe(false);
    expect(card.close()).toBe(false);
  });

  test("a command played before the table is clear does not cost the player the card", () => {
    const card = mounted();
    expect(card.pending).toBe(true);
    mocks.unread = false;
    card.tryOpen(() => false);
    card.tryOpen(yes);
    expect(card.open).toBe(true);
  });

  const begins = { type: "stepChanged", from: { phase: "setup" }, to: { phase: "player" } };
  const trail = (...by: string[]) => by.map((playerId, index) => ({ playerId, events: index === 1 ? [begins] : [] }));

  test("in a tab area it goes with a move made here, not with another device's; beside the table it stays", () => {
    const play = (by: string, smallScreen: boolean): boolean => {
      mocks.state.gameId = `tab-${by}-${smallScreen}`;
      Object.assign(mocks.state, { version: 2, commandTrail: trail("host", "me") });
      const card = mounted();
      card.tryOpen(yes);
      expect(card.open).toBe(true);
      Object.assign(mocks.state, { version: 3, commandTrail: trail("host", "me", by) });
      card.played(2, smallScreen);
      return card.open;
    };
    expect(play("host", true)).toBe(true);
    expect(play("me", true)).toBe(false);
    expect(play("me", false)).toBe(true);
  });

  test("a guest who reloads in round 1 gets it only if they have not played", () => {
    const opens = (...by: string[]): boolean => {
      mocks.state.gameId = `reload-${by.length}-${by.at(-1)}`;
      Object.assign(mocks.state, { version: by.length, commandTrail: trail(...by) });
      const card = mounted();
      card.tryOpen(yes);
      return card.open;
    };
    expect(opens("host", "me", "host")).toBe(true);
    expect(opens("host", "me", "host", "me")).toBe(false);
  });

  test("holds the story's next line until it is closed or a command is played", () => {
    const card = mounted();
    card.tryOpen(yes);
    expect(card.holdsStory).toBe(true);
    mocks.state.version = 4;
    card.played(3, false);
    expect(card.open).toBe(true);
    expect(card.holdsStory).toBe(false);
    mocks.state.version = 3;
    expect(card.holdsStory, "an undo does not take the line back").toBe(false);
  });

  test("stays away, and holds nothing back, where it has nothing to do", () => {
    const quiet: [string, () => void][] = [
      ["one-off game", () => (mocks.state.config = {})],
      ["setting off", () => (mocks.settings.missionCard = false)],
      ["lesson", () => (mocks.guidedRun = {})],
      ["game already under way", () => (mocks.unread = false)],
      ["no points", () => (mocks.points = [])],
    ];
    for (const [why, arrange] of quiet) {
      mocks.state.gameId = `quiet-${why}`;
      const before = { config: mocks.state.config, settings: { ...mocks.settings }, points: mocks.points };
      arrange();
      const card = mounted();
      expect(card.pending, why).toBe(false);
      card.tryOpen(yes);
      expect(card.open, why).toBe(false);
      mocks.state.config = before.config;
      Object.assign(mocks, { settings: before.settings, points: before.points, guidedRun: null, unread: true });
    }
    expect(redraw).not.toHaveBeenCalled();
  });

  test("its Mission guide button leaves it open, and its close button closes it", () => {
    const card = mounted();
    card.press("guide");
    expect(openGuide, "nothing is up to press").not.toHaveBeenCalled();
    card.tryOpen(yes);
    card.press("guide");
    expect(openGuide).toHaveBeenCalledTimes(1);
    expect(card.open).toBe(true);
    card.press("close");
    expect(card.open).toBe(false);
  });

  test("goes with the game's end", () => {
    const card = mounted();
    card.tryOpen(yes);
    Object.assign(mocks.state, { game: { step: { phase: "player" }, outcome: { winner: "players" } } });
    expect(card.open).toBe(false);
  });
});
