// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("phaser", () => ({ default: { Scene: class {}, Scenes: { Events: {} } } }));
import { SCENES } from "../keys.js";
import { PlayerStatsState, PlayerStatsStore } from "../../shared/stores/player-stats.store.js";
import type { PlayerStats } from "../../view/player-stats-model.js";
import { statsInputOf } from "../player-stats-input.js";
import { mem } from "../player-stats-state.js";
import type { PlayerStatsData } from "../player-stats-state.js";
import type { StatsDecks } from "./deck-showcase.js";
import { PlayerStatsFlow, type PlayerStatsFlowDeps, type StatsFlowPage } from "./flow.js";

// The page model words everything through the card pool and the UI kit; nothing here draws.
vi.mock("../../view/player-stats-page-model.js", () => ({ SIDE_LIST_MIN_SCREEN: 720, statsPageModelOf: () => ({}) }));
vi.mock("../player-stats-input.js", () => ({ statsInputOf: vi.fn(() => ({})) }));
// The glyph specs draw through Phaser's glyph widget.
vi.mock("../../ui/glyph-hints.js", () => ({ specsForShortcuts: () => null }));
vi.mock("./deck-showcase.js", () => ({
  withCurrentNames: (stats: unknown) => stats,
  showcaseFromStats: (deck: unknown, _key: string, data: object, asPlayed?: object, focusKey?: string) => ({
    ...{ deck, showcase: true, data },
    ...(asPlayed ? { asPlayed, focusKey } : {}),
  }),
}));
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

function setup(
  data: PlayerStatsData = {},
  stops: string[] = [],
  decks?: () => Promise<StatsDecks>,
  moves: Partial<Pick<PlayerStatsFlowDeps, "assign" | "unassign" | "history" | "keepRecord">> = {},
) {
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
    ...(decks ? { decks } : {}),
    ...moves,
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
    const loaded = s.flow.load();
    s.reads[0]!.resolve(stats());
    await loaded;
    expect(mem).toMatchObject({ tab: "cards", source: "you", hero: 1 });
    expect(s.st.stats).not.toBeNull();
    expect(s.changed).toHaveBeenCalledTimes(1);
  });

  it("still opens on that tab when packs or a sync bring a newer read first, and only once", async () => {
    mem.source = "everyone";
    const s = setup({ tab: "cards", heroId: "01010a" });
    void s.flow.load();
    const newer = s.flow.load();
    s.reads[0]!.resolve(stats());
    s.reads[1]!.resolve(stats());
    await newer;
    expect(mem).toMatchObject({ tab: "cards", source: "you", hero: 1 });
    mem.tab = "decks";
    const later = s.flow.load();
    s.reads[2]!.resolve(stats());
    await later;
    expect(mem.tab).toBe("decks");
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
    const loaded = s.flow.load();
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
    s.flow.heard({ type: "card", cardId: "01001a", face: { kind: "alterEgo" } });
    expect(s.launch).toHaveBeenLastCalledWith(SCENES.inspect, {
      card: { cardId: "01001a", face: { kind: "alterEgo" } },
    });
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

describe("PlayerStatsFlow: the Show more popup (#1135)", () => {
  const popupPage = (over: Partial<StatsFlowPage> = {}): StatsFlowPage => ({ grid: null, list: null, ...over });

  it("Back closes an open popup first and leaves the screen only when none was open", () => {
    const s = setup({ from: SCENES.decks });
    const closeMore = vi.fn(() => true);
    s.setPage(popupPage({ closeMore }));
    s.flow.back();
    expect(closeMore).toHaveBeenCalledTimes(1);
    expect(s.leave).not.toHaveBeenCalled();
    expect(s.close).not.toHaveBeenCalled();
    closeMore.mockReturnValue(false);
    s.flow.back();
    expect(s.leave).toHaveBeenCalledTimes(1);
  });

  it("Back over an overlay closes the popup, not the overlay", () => {
    const s = setup({ overlay: true });
    s.setPage(popupPage({ closeMore: () => true }));
    s.flow.back();
    expect(s.close).not.toHaveBeenCalled();
  });

  it("moreOpen follows the page's popup", () => {
    const s = setup();
    expect(s.flow.moreOpen()).toBe(false);
    s.setPage(popupPage());
    expect(s.flow.moreOpen()).toBe(false);
    s.setPage(popupPage({ more: {} }));
    expect(s.flow.moreOpen()).toBe(true);
  });

  it("LB / RB do nothing while the popup is open, and step the tab when it is closed", () => {
    const s = setup();
    s.st.stats = stats();
    s.setPage(popupPage({ more: {} }));
    s.flow.stepTab(1);
    expect(mem.tab).toBe("overview");
    expect(s.changed).not.toHaveBeenCalled();
    s.setPage(popupPage());
    s.flow.stepTab(1);
    expect(mem.tab).toBe("heroes");
  });

  it("LT / RT do nothing while the popup is open, and move the grid when it is closed", () => {
    const s = setup();
    s.st.stats = stats();
    mem.tab = "matchups";
    s.setPage(popupPage({ more: {} }));
    s.flow.trigger("rt");
    expect(mem.grid).toBe("heroes");
    s.setPage(popupPage());
    s.flow.trigger("rt");
    expect(mem.grid).toBe("modulars");
  });

  it("View does not flip You / Everyone while the popup is open, and does when it is closed", () => {
    const s = setup();
    s.st.stats = stats();
    s.setPage(popupPage({ more: {} }));
    s.flow.toggleSource();
    expect(mem.source).toBe("you");
    s.setPage(popupPage());
    s.flow.toggleSource();
    expect(mem.source).toBe("everyone");
  });

  it("X does not move to the filters while the popup is open, and does when it is closed", () => {
    const s = setup({}, ["filter:hero"]);
    s.setPage(popupPage({ more: {} }));
    s.flow.focusFilters();
    expect(s.focusKey).not.toHaveBeenCalled();
    s.setPage(popupPage());
    s.flow.focusFilters();
    expect(s.focusKey).toHaveBeenCalledWith("filter:hero");
  });

  it("PageUp / PageDown and Home / End scroll the popup, not the grid or list under it", () => {
    const s = setup();
    const grid = { page: vi.fn(), edge: vi.fn() };
    const scroller = { clientHeight: 200, scrollHeight: 900, scrollBy: vi.fn(), scrollTo: vi.fn() };
    s.setPage(popupPage({ grid, moreScroller: scroller as unknown as HTMLElement }));
    s.flow.pageFocus(1);
    s.flow.pageFocus(-1);
    expect(scroller.scrollBy).toHaveBeenNthCalledWith(1, { top: 180 });
    expect(scroller.scrollBy).toHaveBeenNthCalledWith(2, { top: -180 });
    s.flow.focusEdge("home");
    s.flow.focusEdge("end");
    expect(scroller.scrollTo).toHaveBeenNthCalledWith(1, { top: 0 });
    expect(scroller.scrollTo).toHaveBeenNthCalledWith(2, { top: 900 });
    expect(grid.page).not.toHaveBeenCalled();
    expect(grid.edge).not.toHaveBeenCalled();
    expect(s.focusKey).not.toHaveBeenCalled();
  });

  it("moreChanged with the same strip does nothing", () => {
    const s = setup();
    s.keys();
    s.flow.moreChanged(null, null);
    expect(s.changed).not.toHaveBeenCalled();
    s.flow.moreChanged("a", null);
    s.flow.moreChanged("a", null);
    expect(s.changed).toHaveBeenCalledTimes(1);
  });

  const build = (s: ReturnType<typeof setup>) =>
    s.flow.build({ width: 1280, height: 720 }, {
      leases: { begin: vi.fn() },
      glyphs: {},
      sync: null,
    } as unknown as Parameters<PlayerStatsFlow["build"]>[1]);

  it("moreChanged redraws with the new strip's id, and with none once it closes", () => {
    const s = setup();
    build(s);
    expect(vi.mocked(statsInputOf).mock.lastCall?.[0]).toMatchObject({ moreId: null });
    s.flow.moreChanged("a", null);
    expect(s.changed).toHaveBeenCalledTimes(1);
    build(s);
    expect(vi.mocked(statsInputOf).mock.lastCall?.[0]).toMatchObject({ moreId: "a" });
    s.flow.moreChanged(null, "a");
    expect(s.changed).toHaveBeenCalledTimes(2);
    build(s);
    expect(vi.mocked(statsInputOf).mock.lastCall?.[0]).toMatchObject({ moreId: null });
  });

  it("on keys the ring goes into Close once the popup draws, and back to the strip's button on close", async () => {
    const s = setup();
    s.keys();
    s.flow.moreChanged("a", null);
    expect(s.focusKey).not.toHaveBeenCalled();
    s.drawn();
    await flush();
    expect(s.focusKey).toHaveBeenLastCalledWith("more:close");
    s.flow.moreChanged(null, "a");
    s.drawn();
    await flush();
    expect(s.focusKey).toHaveBeenLastCalledWith("more:a");
    expect(s.focusKey).toHaveBeenCalledTimes(2);
  });

  it("with a finger or a mouse, opening and closing the popup moves no focus", async () => {
    const s = setup();
    s.flow.moreChanged("a", null);
    s.drawn();
    s.flow.moreChanged(null, "a");
    s.drawn();
    await flush();
    expect(s.focusKey).not.toHaveBeenCalled();
    expect(s.changed).toHaveBeenCalledTimes(2);
  });

  it("closing with no previous strip focuses nothing", async () => {
    const s = setup();
    s.keys();
    s.flow.moreChanged("a", null);
    s.drawn();
    await flush();
    s.focusKey.mockClear();
    s.flow.moreChanged(null, null);
    s.drawn();
    await flush();
    expect(s.focusKey).not.toHaveBeenCalled();
  });
});

describe("PlayerStatsFlow: a deck's Showcase", () => {
  const deck = { id: "d1" } as never;

  it("opens the deck it knows by that key, and nothing for one it doesn't", async () => {
    const s = setup({ from: SCENES.title }, [], async () => new Map([["custom:d1", deck]]));
    void s.flow.load();
    await flush();
    s.flow.heard({ type: "showcase", deckKey: "custom:gone" });
    expect(s.leave).not.toHaveBeenCalled();
    s.flow.heard({ type: "showcase", deckKey: "custom:d1" });
    expect(s.leave).toHaveBeenCalledExactlyOnceWith(SCENES.deckCheck, {
      deck,
      showcase: true,
      data: { from: SCENES.title },
    });
  });

  it("comes back to the button it left from, once the decks are in: the keys' focus, or a finger's place in the list", async () => {
    for (const keyed of [true, false]) {
      const s = setup({ focusKey: "showcase:custom:d1" }, [], async () => new Map([["custom:d1", deck]]));
      if (keyed) s.keys();
      const list = document.createElement("div");
      list.innerHTML = '<div data-stop="row:1"></div><div data-stop="showcase:custom:d1"></div>';
      document.body.append(list);
      const scrolled = vi.fn();
      list.querySelector<HTMLElement>('[data-stop^="showcase"]')!.scrollIntoView = scrolled;
      s.setPage({ list } as unknown as StatsFlowPage);
      void s.flow.load();
      s.reads[0]!.resolve(stats());
      await flush();
      await flush();
      s.drawn();
      await flush();
      if (keyed) expect(s.focusKey).toHaveBeenCalledExactlyOnceWith("showcase:custom:d1");
      else expect(s.focusKey).not.toHaveBeenCalled();
      expect(scrolled).toHaveBeenCalledTimes(keyed ? 0 : 1);
      list.remove();
    }
  });

  it("offers none when the decks can't be read", async () => {
    const s = setup({}, [], () => Promise.reject(new Error("blocked")));
    void s.flow.load();
    await flush();
    s.flow.heard({ type: "showcase", deckKey: "custom:d1" });
    expect(s.leave).not.toHaveBeenCalled();
  });
});

describe("moving games to a deck (#1827)", () => {
  const saved = [{ id: "d1", name: "Tempo", identityCardId: "01001a", aspects: [] }];
  const decks = Object.assign(new Map(saved.map((d) => [`custom:${d.id}`, d])), { saved }) as unknown as StatsDecks;
  const loose = { id: "loose:01001a:", name: "Loose", identityCardId: "01001a", aspects: [], allGames: 2 };

  async function asked() {
    const assign = vi.fn(() => true);
    const unassign = vi.fn(() => true);
    const t = setup({}, [], async () => decks, { assign, unassign });
    const loading = t.flow.load();
    t.reads[0]!.resolve(stats({ decks: [{ ...loose, assigned: [] }] as never }));
    await loading;
    return { ...t, assign, unassign };
  }

  it("asks first, then moves the games and reads them again; Back steps out without moving", async () => {
    const t = await asked();
    t.flow.heard({ type: "assign", deckKey: loose.id });
    expect(t.flow.moreOpen()).toBe(true);
    t.flow.heard({ type: "assign-pick", deckKey: "custom:d1" });
    t.flow.back();
    t.flow.back();
    expect(t.flow.moreOpen()).toBe(false);
    expect(t.leave).not.toHaveBeenCalled();
    expect(t.assign).not.toHaveBeenCalled();
    t.flow.heard({ type: "assign", deckKey: loose.id });
    t.flow.heard({ type: "assign-pick", deckKey: "custom:d1" });
    t.flow.heard({ type: "assign-confirm" });
    expect(t.assign).toHaveBeenCalledWith(loose.id, "custom:d1");
    expect(t.reads).toHaveLength(2);
    expect(t.flow.moreOpen()).toBe(false);
  });

  it("undo moves them back and reads them again", async () => {
    const t = await asked();
    t.flow.heard({ type: "unassign", deckKey: loose.id });
    expect(t.unassign).toHaveBeenCalledWith(loose.id);
    expect(t.reads).toHaveLength(2);
  });
});

describe("PlayerStatsFlow: an undo that can't be saved (#1827)", () => {
  it("says so in the dialog, and Back closes it to the Undo button", async () => {
    const s = setup({}, [], undefined, { unassign: () => false });
    s.keys();
    void s.flow.load();
    s.reads[0]!.resolve(stats());
    await flush();
    s.flow.heard({ type: "unassign", deckKey: "loose:a:" });
    const model = s.flow.build({ width: 1440, height: 980 }, {
      leases: { begin: () => {} },
      glyphs: {},
      sync: null,
    } as never).model;
    expect(model.assign?.intro).toBe("This device could not undo the choice.");
    expect(model.assign?.confirm).toBeNull();
    s.flow.back();
    s.drawn();
    await flush();
    expect(s.focusKey).toHaveBeenLastCalledWith("unassign:loose:a:");
  });
});

describe("PlayerStatsFlow: an undo under a filter (#1827)", () => {
  const withMoved = stats({
    decks: [{ id: "custom:d1", assigned: [{ from: "loose:a:", name: "Old", games: 1 }] }],
  } as unknown as Partial<PlayerStats>);

  it.each([
    [["assign:loose:a:", "row:deck:custom:d1", "tab:decks"], "assign:loose:a:"],
    [["row:deck:custom:d1", "tab:decks"], "row:deck:custom:d1"],
    [["tab:decks"], "tab:decks"],
  ])("puts the ring on a stop that is there (%j)", async (there, wanted) => {
    const s = setup({}, there, undefined, { unassign: () => true });
    s.keys();
    void s.flow.load();
    s.reads[0]!.resolve(withMoved);
    await flush();
    s.flow.heard({ type: "unassign", deckKey: "loose:a:" });
    s.reads[1]!.resolve(stats());
    await flush();
    s.drawn();
    await flush();
    expect(s.focusKey).toHaveBeenLastCalledWith(wanted);
  });
});

describe("PlayerStatsFlow: decks read before the startup packs were in (#1827)", () => {
  it("reads them again once the packs have loaded", async () => {
    let loaded = (): void => {};
    const packsPending = new Promise<void>((resolve) => (loaded = resolve));
    const read = vi.fn(async () =>
      read.mock.calls.length === 1 ? Object.assign(new Map(), { packsPending }) : new Map(),
    );
    const s = setup({}, [], read as never);
    void s.flow.load();
    await flush();
    expect(read).toHaveBeenCalledTimes(1);
    loaded();
    await flush();
    expect(read).toHaveBeenCalledTimes(2);
  });
});

describe("PlayerStatsFlow: a move under a filter (#1827)", () => {
  const saved = [{ id: "d1", name: "Tempo", identityCardId: "01001a", aspects: [], source: { kind: "userBuilt" } }];
  const decks = Object.assign(new Map(saved.map((d) => [`custom:${d.id}`, d])), { saved }) as unknown as StatsDecks;
  const loose = { id: "loose:01001a:", name: "Loose", identityCardId: "01001a", aspects: [], allGames: 2 };

  it.each([
    [["row:deck:custom:d1", "tab:decks"], "row:deck:custom:d1"],
    [["tab:decks"], "tab:decks"],
  ])("puts the ring on a stop that is there (%j)", async (there, wanted) => {
    const s = setup({}, there, async () => decks, { assign: () => true });
    s.keys();
    void s.flow.load();
    s.reads[0]!.resolve(stats({ decks: [{ ...loose, assigned: [] }] as never }));
    await flush();
    s.flow.heard({ type: "assign", deckKey: loose.id });
    s.flow.heard({ type: "assign-pick", deckKey: "custom:d1" });
    s.flow.heard({ type: "assign-confirm" });
    s.reads[1]!.resolve(stats());
    await flush();
    // The question's own focus moves are drawn too.
    for (let i = 0; i < 3; i++) {
      s.drawn();
      await flush();
    }
    expect(s.focusKey).toHaveBeenLastCalledWith(wanted);
  });
});

describe("PlayerStatsFlow: a deck's History (#1827)", () => {
  const copy = {
    ...{ id: "d1", name: "Tempo", identityCardId: "01001a", aspects: [], cards: [], source: { kind: "userBuilt" } },
    lineage: {
      keep: true,
      from: [{ key: "custom:p", name: "Webs", at: 5, identityCardId: "01001a", aspects: [], cards: [] }],
    },
  };
  const decks = Object.assign(new Map([["custom:d1", copy]]), { saved: [copy] }) as unknown as StatsDecks;
  const row = { id: "custom:d1", name: "Tempo", identityCardId: "01001a", assigned: [], lists: [] };
  const counted = (games: number) =>
    ({
      parentName: "Webs",
      carriedName: "Webs",
      history: {
        cardNames: {},
        ...{ started: false, parentNewestStart: null, own: { games, wins: 0 }, carried: { games: 2, wins: 1 } },
        versions: [
          { id: "v", current: true, list: null, games, wins: 0, playedTo: 7, plays: { c: 2 }, activations: {} },
        ],
      },
    }) as never;
  const modelOf = (s: ReturnType<typeof setup>) =>
    s.flow.build({ width: 1440, height: 980 }, { leases: { begin: () => {} }, glyphs: {}, sync: null } as never).model
      .history;

  async function opened(moves: Parameters<typeof setup>[3], stops: string[] = ["history:custom:d1", "tab:decks"]) {
    const s = setup({}, stops, async () => decks, moves);
    void s.flow.load();
    s.reads[0]!.resolve(stats({ decks: [row] as never }));
    await flush();
    s.flow.heard({ type: "history", deckKey: "custom:d1" });
    return s;
  }

  it("says it is counting, shows the count, and Back closes it to its button", async () => {
    const s = await opened({ history: async () => counted(3) });
    s.keys();
    expect(modelOf(s)?.message).toBe("Counting your games…");
    await flush();
    expect(modelOf(s)?.total).toBe("All together: 5 games · 20% won");
    expect(s.flow.moreOpen()).toBe(true);
    s.flow.back();
    expect(s.leave).not.toHaveBeenCalled();
    expect(s.flow.moreOpen()).toBe(false);
    s.drawn();
    await flush();
    expect(s.focusKey).toHaveBeenLastCalledWith("history:custom:d1");
  });

  it("drops a count that an older request answers last", async () => {
    const answers: ((read: never) => void)[] = [];
    const s = await opened({ history: () => new Promise((resolve) => answers.push(resolve as never)) });
    s.flow.heard({ type: "history", deckKey: "custom:d1" });
    answers[1]!(counted(4));
    await flush();
    answers[0]!(counted(1));
    await flush();
    expect(modelOf(s)?.total).toContain("6 games");
  });

  it("stores the other answer and counts again, and says when it can't be saved", async () => {
    const keepRecord = vi.fn(async (_id: string, keep: boolean) => ({ ...copy, lineage: { ...copy.lineage, keep } }));
    const s = await opened({ history: async () => counted(3), keepRecord: keepRecord as never });
    await flush();
    s.flow.heard({ type: "history-keep", keep: false });
    await flush();
    expect(keepRecord).toHaveBeenCalledWith("d1", false);
    expect(modelOf(s)?.keep?.checked).toBe(false);
    expect(s.reads).toHaveLength(2);
    const refused = await opened({ history: async () => counted(3), keepRecord: () => Promise.reject(new Error()) });
    await flush();
    refused.flow.heard({ type: "history-keep", keep: false });
    await flush();
    expect(modelOf(refused)).toMatchObject({ failed: true, keep: { checked: true } });
    expect(refused.reads).toHaveLength(1);
  });

  it("keeps the answer on screen whatever was being read or counted as it was given", async () => {
    const answers: ((read: never) => void)[] = [];
    const reads: ((decks: StatsDecks) => void)[] = [];
    let stored = copy;
    const now = () => Object.assign(new Map([["custom:d1", stored]]), { saved: [stored] }) as unknown as StatsDecks;
    const s = setup({}, ["history:custom:d1"], () => new Promise((resolve) => reads.push(resolve)), {
      history: () => new Promise((resolve) => answers.push(resolve as never)),
      keepRecord: async (_id, keep) => (stored = { ...copy, lineage: { ...copy.lineage, keep } }) as never,
    });
    const checked = () => modelOf(s)?.keep?.checked;
    void s.flow.load();
    s.reads[0]!.resolve(stats({ decks: [row] as never }));
    reads[0]!(now());
    await flush();
    s.flow.heard({ type: "history", deckKey: "custom:d1" });
    answers[0]!(counted(3));
    await flush();
    // Counting again, and the decks being read again, as the player answers.
    void s.flow.load();
    reads[1]!(now());
    await flush();
    void s.flow.load();
    const before = now();
    s.flow.heard({ type: "history-keep", keep: false });
    await flush();
    expect(checked()).toBe(false);
    answers[1]!(counted(3));
    await flush();
    expect(checked()).toBe(false);
    reads[2]!(before);
    await flush();
    answers[2]!(counted(3));
    await flush();
    expect(checked()).toBe(false);
    reads[3]!(now());
    await flush();
    answers[3]!(counted(4));
    await flush();
    expect(checked()).toBe(false);
    expect(modelOf(s)?.total).toContain("4 games");
  });

  it("opens a version's Showcase under its name, with its own games", async () => {
    const s = await opened({ history: async () => counted(3) });
    await flush();
    s.flow.heard({ type: "history-showcase", version: 0 });
    expect(s.leave.mock.calls[0]![0]).toBe(SCENES.deckCheck);
    expect(s.leave.mock.calls[0]![1]).toMatchObject({
      deck: { id: "d1", name: "Tempo · Version 1" },
      asPlayed: { at: 7, usage: { games: 3, plays: { c: 2 } } },
      focusKey: "history:custom:d1",
    });
  });
});
