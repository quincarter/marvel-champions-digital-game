// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("phaser", () => ({ default: { Scene: class {}, Scenes: { Events: {} } } }));
import { SCENES } from "../keys.js";
import { PlayerStatsState, PlayerStatsStore } from "../../shared/stores/player-stats.store.js";
import type { PlayerStats } from "../../view/player-stats-model.js";
import { mem } from "../player-stats-state.js";
import type { PlayerStatsData } from "../player-stats-state.js";
import { PlayerStatsFlow, type StatsFlowPage } from "./flow.js";

// The page model words everything through the card pool and the UI kit; nothing here draws.
vi.mock("../../view/player-stats-page-model.js", () => ({ SIDE_LIST_MIN_SCREEN: 720, statsPageModelOf: () => ({}) }));
vi.mock("../player-stats-input.js", () => ({ statsInputOf: () => ({}) }));
// The glyph specs draw through Phaser's glyph widget.
vi.mock("../../ui/glyph-hints.js", () => ({ specsForShortcuts: () => null }));
vi.mock("../player-stats-looks.js", () => ({ playerStatsLooks: () => ({}) }));
vi.mock("../../content/pool.js", () => ({ currentCardsById: () => new Map([["01001a", {}]]) }));
vi.mock("../../global-stats/global-consent.js", () => ({ readConsent: () => "off" }));
vi.mock("../player-stats-everyone.js", () => ({
  StatsEveryone: class {
    global = { kind: "idle" };
    shareFailed = false;
    wantsRead = false;
    retryIfUnavailable(): void {}
    noteShare(): void {}
    read = vi.fn(async () => undefined);
    share = vi.fn(async () => true as boolean | null);
  },
}));

const stats = (over: Partial<PlayerStats> = {}): PlayerStats =>
  ({
    sections: [{ id: "heroes" }, { id: "villains" }],
    matchups: null,
    allCards: null,
    decks: [],
    heroCards: [{ identityCardId: "01001a" }, { identityCardId: "01010a" }],
    filterOptions: { heroes: [{ id: "01001a" }], villains: ["rhino"], difficulties: ["standard"] },
    ...over,
  }) as unknown as PlayerStats;

function setup(data: PlayerStatsData = {}, stops: string[] = []) {
  const store = new PlayerStatsStore(new PlayerStatsState(data));
  const changed = vi.spyOn(store, "changed");
  const leave = vi.fn();
  const launch = vi.fn();
  const close = vi.fn();
  let focused: string | null = null;
  const focusKey = vi.fn((key: string) => (focused = key));
  const draws: ((drawn: boolean) => void)[] = [];
  const afterDraw = vi.fn(() => new Promise<boolean>((resolve) => draws.push(resolve)));
  const reads: { filter: unknown; resolve: (stats: PlayerStats) => void; reject: (error: unknown) => void }[] = [];
  const read = vi.fn(
    (filter: unknown) =>
      new Promise<PlayerStats>((resolve, reject) => {
        reads.push({ filter, resolve, reject });
      }),
  );
  let alive = true;
  let byKeys = false;
  let page: StatsFlowPage | null = null;
  const flow = new PlayerStatsFlow({
    host: { leave, launch },
    store,
    focus: { focused: () => focused, focusKey, has: (key) => stops.includes(key) },
    afterDraw,
    alive: () => alive,
    read,
    byKeys: () => byKeys,
    page: () => page,
    close,
  });
  return {
    flow,
    st: store.st,
    changed,
    leave,
    launch,
    close,
    focusKey,
    reads,
    read,
    drawn: (value = true) => draws.splice(0).forEach((settle) => settle(value)),
    gone: () => (alive = false),
    keys: () => (byKeys = true),
    setPage: (next: StatsFlowPage) => (page = next),
  };
}

const flush = async (): Promise<void> => {
  for (let i = 0; i < 4; i++) await Promise.resolve();
};

beforeEach(() => {
  Object.assign(mem, {
    tab: "overview",
    hero: 0,
    filter: {},
    source: "you",
    cameFrom: null,
    hideSignature: false,
    filtersOpen: false,
    grid: "heroes",
    counts: false,
    played: true,
    flipped: false,
    view: "heat",
  });
});

describe("PlayerStatsFlow: Back", () => {
  it("goes back to the screen that opened it, once, with what it handed over", () => {
    const s = setup({ from: SCENES.decks, backData: { deckId: "d" } });
    s.flow.heard({ type: "back" });
    expect(s.leave).toHaveBeenCalledTimes(1);
    expect(s.leave).toHaveBeenCalledWith(SCENES.decks, { deckId: "d" });
    expect(s.close).not.toHaveBeenCalled();
  });

  it("goes to the Trophy Room when opened with no screen named", () => {
    const s = setup();
    s.flow.back();
    expect(s.leave).toHaveBeenCalledWith(SCENES.trophyRoom, {});
  });

  it("over Settings or Pause, closes the overlay instead of changing screen", () => {
    const s = setup({ from: SCENES.pause, overlay: true });
    s.flow.back();
    expect(s.close).toHaveBeenCalledTimes(1);
    expect(s.leave).not.toHaveBeenCalled();
  });
});

describe("PlayerStatsFlow: reads", () => {
  it("the first read opens on the tab and hero the visit named, as your own numbers", async () => {
    mem.source = "everyone";
    const s = setup({ tab: "cards", heroId: "01010a" });
    const loaded = s.flow.load(true);
    s.reads[0]!.resolve(stats());
    await loaded;
    expect(mem).toMatchObject({ tab: "cards", source: "you", hero: 1 });
    expect(s.st.stats).not.toBeNull();
    expect(s.changed).toHaveBeenCalledTimes(1);
  });

  it("drops a fold that answers after a newer one began", async () => {
    const s = setup();
    const first = s.flow.load();
    const second = s.flow.load();
    const newer = stats();
    s.reads[1]!.resolve(newer);
    await second;
    s.reads[0]!.resolve(stats({ decks: [{}] as never }));
    await first;
    expect(s.st.stats).toBe(newer);
    expect(s.changed).toHaveBeenCalledTimes(1);
  });

  it("a read that answers after the page left writes nothing", async () => {
    const s = setup();
    const loaded = s.flow.load(true);
    s.gone();
    s.reads[0]!.resolve(stats());
    await loaded;
    expect(s.st.stats).toBeNull();
    expect(s.changed).not.toHaveBeenCalled();
  });

  it("a read that fails says so", async () => {
    const s = setup();
    const loaded = s.flow.load();
    s.reads[0]!.reject(new Error("no worker"));
    await loaded;
    expect(s.st.failed).toBe(true);
    expect(s.changed).toHaveBeenCalledTimes(1);
  });

  it("a filter chip steps the filter, shows it at once and folds the games again under it", async () => {
    const s = setup();
    s.st.stats = stats();
    s.flow.heard({ type: "filter", filter: "villain" });
    expect(mem.filter).toEqual({ villain: "rhino" });
    expect(s.changed).toHaveBeenCalledTimes(1);
    expect(s.read).toHaveBeenCalledWith({ villain: "rhino" });
    s.flow.heard({ type: "filter", filter: "toggle" });
    expect(mem.filtersOpen).toBe(true);
  });
});

describe("PlayerStatsFlow: focus after a change", () => {
  it("LB / RB step the tab and focus it once the draw shows it", async () => {
    const s = setup();
    s.st.stats = stats();
    s.flow.stepTab(1);
    expect(mem.tab).toBe("heroes");
    expect(s.focusKey).not.toHaveBeenCalled();
    s.drawn();
    await flush();
    expect(s.focusKey).toHaveBeenCalledWith("tab:heroes");
  });

  it("a focus waiting on a draw moves nothing when the page went first", async () => {
    const s = setup();
    s.st.stats = stats();
    s.flow.stepTab(-1);
    s.drawn(false);
    await flush();
    expect(s.focusKey).not.toHaveBeenCalled();
  });

  it("LT / RT step the hero on Cards by hero, and pick the grid on Matchups", async () => {
    const s = setup();
    s.st.stats = stats();
    mem.tab = "cards";
    s.flow.trigger("rt");
    expect(mem.hero).toBe(1);
    s.drawn();
    await flush();
    expect(s.focusKey).toHaveBeenCalledWith("hero:01010a");
    mem.tab = "matchups";
    s.flow.trigger("rt");
    expect(mem.grid).toBe("modulars");
  });

  it("View flips You / Everyone and focuses the side chosen", async () => {
    const s = setup();
    s.st.stats = stats();
    s.flow.toggleSource();
    expect(mem.source).toBe("everyone");
    s.drawn();
    await flush();
    expect(s.focusKey).toHaveBeenCalledWith("source:everyone");
  });

  it("X opens the folded filters on a phone and lands on the hero chip after the draw; else it goes straight there", async () => {
    const folded = setup({}, ["filter:toggle"]);
    folded.flow.focusFilters();
    expect(mem.filtersOpen).toBe(true);
    folded.drawn();
    await flush();
    expect(folded.focusKey).toHaveBeenCalledWith("filter:hero");
    const open = setup({}, ["filter:hero"]);
    open.flow.focusFilters();
    expect(open.focusKey).toHaveBeenCalledWith("filter:hero");
    const everyone = setup({}, ["source:you"]);
    everyone.flow.focusFilters();
    expect(everyone.focusKey).toHaveBeenCalledWith("source:you");
  });

  it("PageUp / PageDown and Home / End walk the grid's cells while the grid is up", () => {
    const s = setup();
    const grid = { page: vi.fn(), edge: vi.fn() };
    s.setPage({ grid, list: null });
    s.flow.pageFocus(1);
    s.flow.focusEdge("end");
    expect(grid.page).toHaveBeenCalledWith(1);
    expect(grid.edge).toHaveBeenCalledWith("end");
    expect(s.focusKey).toHaveBeenCalledWith("grid:cell");
  });
});

describe("PlayerStatsFlow: leaving and launching", () => {
  it("a record's View game opens Past games, whose Back returns here on the same tab", () => {
    const s = setup({ from: SCENES.title });
    mem.tab = "records";
    s.flow.heard({ type: "open-game", gameId: "g1" });
    expect(s.leave).toHaveBeenCalledWith(SCENES.pastGames, {
      gameId: "g1",
      from: SCENES.playerStats,
      backData: { from: SCENES.title, tab: "records" },
    });
  });

  it("a card the stats name opens in Inspect only when the pool has it; a hold opens it on its face", () => {
    const s = setup();
    s.flow.heard({ type: "card", cardId: "nope" });
    expect(s.launch).not.toHaveBeenCalled();
    s.flow.heard({ type: "card", cardId: "01001a" });
    expect(s.launch).toHaveBeenCalledWith(SCENES.inspect, { card: { cardId: "01001a", face: { kind: "front" } } });
    s.flow.inspectHeld("01001a", { kind: "back" });
    expect(s.launch).toHaveBeenLastCalledWith(SCENES.inspect, { card: { cardId: "01001a", face: { kind: "back" } } });
  });

  it("Share my games turned on redraws, and focuses the switch only on the keyboard or a pad", async () => {
    const s = setup();
    await s.flow.share();
    expect(s.changed).toHaveBeenCalledTimes(1);
    expect(s.st.everyone.share).toHaveBeenCalledTimes(1);
    s.drawn();
    await flush();
    expect(s.focusKey).not.toHaveBeenCalled();
    s.keys();
    await s.flow.share();
    s.drawn();
    await flush();
    expect(s.focusKey).toHaveBeenCalledWith("source:you");
  });
});
