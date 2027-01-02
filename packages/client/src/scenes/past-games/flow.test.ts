import { describe, expect, it, vi } from "vitest";
import {
  PastGamesState,
  PastGamesStore,
  type PastGamesKept,
  type PastGamesOpening,
} from "../../shared/stores/past-games.store.js";
import type { PastGameRow } from "../../view/past-games-model.js";
import { SCENES } from "../keys.js";
import { PastGamesFlow } from "./flow.js";
import { buildPastGamesPage } from "./past-games-page-model.js";

// The page model reads the saves and draws through the UI kit; the actions reach the replay machinery: nothing here draws.
vi.mock("./past-games-page-model.js", () => ({ buildPastGamesPage: vi.fn() }));
const h = vi.hoisted(() => ({
  host: null as null | {
    current(visit: number): boolean;
    visit(): number;
    busy(): unknown;
    setBusy(busy: unknown, visit?: number): void;
    sayIn(visit: number, text: string, ms?: number): void;
  },
  calls: [] as string[],
}));
vi.mock("./past-games-actions.js", () => ({
  PastGamesActions: class {
    constructor(host: NonNullable<typeof h.host>) {
      h.host = host;
    }
    act(row: { id: string }, action: string): void {
      h.calls.push(`act:${row.id}:${action}`);
    }
    openFile(): Promise<void> {
      h.calls.push("open-file");
      return Promise.resolve();
    }
    exportTracker(): Promise<void> {
      h.calls.push("export-tracker");
      return Promise.resolve();
    }
  },
}));
const moved = vi.hoisted(() => ({ any: false, reads: [] as ((names: unknown) => void)[] }));
vi.mock("../../view/assigned-decks-now.js", () => ({
  hasAssignedDecks: () => moved.any,
  assignedDeckNamesNow: () => new Promise((resolve) => moved.reads.push(resolve)),
}));
vi.mock("../../art/art-source.js", () => ({ defaultFaceFor: () => ({ kind: "hero" }) }));
vi.mock("../../view/game-label-names.js", () => ({ cardInPacks: (_packs: unknown, id: string) => ({ id }) }));

const row = (id: string): PastGameRow => ({ id }) as unknown as PastGameRow;

function setup(rows: readonly PastGameRow[] = [], opening: PastGamesOpening = {}) {
  const kept: PastGamesKept = { filter: "all", query: "", listTop: 0, selectedId: null };
  const st = new PastGamesState(opening, kept);
  st.rows = rows;
  const store = new PastGamesStore(st);
  const changed = vi.spyOn(store, "changed");
  const leave = vi.fn();
  const launch = vi.fn();
  let alive = true;
  const focusKey = vi.fn();
  let draw: (drawn: boolean) => void = () => undefined;
  const afterDraw = vi.fn(() => new Promise<boolean>((resolve) => (draw = resolve)));
  const listScroller = { scrollTop: 40 } as unknown as HTMLElement;
  const centerRow = vi.fn();
  const timers: (() => void)[] = [];
  h.calls.length = 0;
  const flow = new PastGamesFlow({
    host: { leave, launch, alive: () => alive } as never,
    store,
    focus: { focusKey },
    afterDraw,
    page: () => ({ listScroller, detailsScroller: null, centerRow }),
    later: (fn) => timers.push(fn),
    saves: {
      delete: vi.fn(async (ids: readonly string[]) => ids.length),
      list: vi.fn(async () => []),
      folded: vi.fn(async () => new Set<string>()),
    },
  });
  return {
    flow,
    st,
    kept,
    changed,
    leave,
    launch,
    focusKey,
    centerRow,
    listScroller,
    timers,
    gone: () => (alive = false),
    drawn: (value = true) => draw(value),
  };
}

const flush = async (): Promise<void> => {
  for (let i = 0; i < 3; i++) await Promise.resolve();
};

describe("PastGamesFlow", () => {
  it("Back leaves for the Title once, and for the screen that sent the player here when there is one", () => {
    const title = setup();
    title.flow.heard({ type: "back" });
    title.flow.back();
    expect(title.leave).toHaveBeenCalledTimes(1);
    expect(title.leave).toHaveBeenCalledWith(SCENES.title);
    const stats = setup([], { from: SCENES.playerStats, backData: { tab: "x" } });
    stats.flow.back();
    expect(stats.leave).toHaveBeenCalledWith(SCENES.playerStats, { tab: "x" });
  });

  it("a replay going onto the board is not walked away from, and a press after Back does nothing", () => {
    const watching = setup();
    watching.st.busy = { id: "g", action: "watch" };
    watching.flow.back();
    expect(watching.leave).not.toHaveBeenCalled();
    const left = setup([row("g")]);
    left.flow.back();
    left.flow.heard({ type: "action", id: "g", action: "share" });
    left.flow.heard({ type: "open-file" });
    expect(h.calls).toEqual([]);
  });

  it("B closes a phone's popup first, then leaves", async () => {
    const s = setup([row("g")]);
    s.kept.selectedId = "g";
    s.st.popupOpen = true;
    s.flow.cancel();
    expect(s.kept.selectedId).toBeNull();
    expect(s.leave).not.toHaveBeenCalled();
    s.drawn();
    await flush();
    expect(s.focusKey).toHaveBeenCalledWith("game:g");
    s.st.popupOpen = false;
    s.flow.cancel();
    expect(s.leave).toHaveBeenCalledWith(SCENES.title);
  });

  it("picking a game shows its details and moves the focus to Watch once that draw has settled", async () => {
    const s = setup([row("g")]);
    s.flow.heard({ type: "select", id: "g" });
    expect(s.kept.selectedId).toBe("g");
    expect(s.focusKey).not.toHaveBeenCalled();
    s.drawn();
    await flush();
    expect(s.focusKey).toHaveBeenCalledWith("action:watch");
    // A popup already up takes no second pick.
    const popup = setup([row("g")]);
    popup.st.popupOpen = true;
    popup.flow.heard({ type: "select", id: "g" });
    expect(popup.kept.selectedId).toBeNull();
  });

  it("a filter resets the list to its top and focuses its tab after the draw, but not once the page has gone", async () => {
    const s = setup();
    s.flow.heard({ type: "filter", filter: "won" });
    expect(s.kept.filter).toBe("won");
    expect(s.st.listFromTop).toBe(true);
    expect(s.listScroller!.scrollTop).toBe(0);
    s.drawn();
    await flush();
    expect(s.focusKey).toHaveBeenCalledWith("filter:won");
    s.flow.heard({ type: "filter", filter: "won" });
    expect(s.changed).toHaveBeenCalledTimes(1);
    const gone = setup();
    gone.flow.heard({ type: "filter", filter: "lost" });
    gone.drawn(false);
    await flush();
    expect(gone.focusKey).not.toHaveBeenCalled();
  });

  it("LB / RB step the tabs round, and not under the popup", () => {
    const s = setup();
    s.flow.stepFilter(-1);
    expect(s.kept.filter).toBe("lost");
    s.flow.stepFilter(1);
    expect(s.kept.filter).toBe("all");
    s.st.popupOpen = true;
    s.flow.stepFilter(1);
    expect(s.kept.filter).toBe("all");
  });

  it("a new search text redraws from the top of the list; the same text does not", () => {
    const s = setup();
    s.flow.search("hulk");
    expect(s.kept.query).toBe("hulk");
    expect(s.st.listFromTop).toBe(true);
    expect(s.changed).toHaveBeenCalledTimes(1);
    s.flow.search("hulk");
    expect(s.changed).toHaveBeenCalledTimes(1);
  });

  it("brings a linked game to the middle of the list once the saves are drawn, and only if its row is there", async () => {
    const s = setup([row("g")], { gameId: "g" });
    expect(s.kept.selectedId).toBe("g");
    s.flow.loaded([]);
    s.drawn();
    await flush();
    expect(s.centerRow).toHaveBeenCalledWith("g");
    const missing = setup([row("other")], { gameId: "g" });
    missing.flow.loaded([]);
    missing.drawn();
    await flush();
    expect(missing.centerRow).not.toHaveBeenCalled();
  });

  it("opening a game from a record shows everything, with that game picked", () => {
    const kept: PastGamesKept = { filter: "won", query: "x", listTop: 90, selectedId: "old" };
    const st = new PastGamesState({ gameId: "g" }, kept);
    expect(kept).toEqual({ filter: "all", query: "", listTop: 0, selectedId: "g" });
    expect(st.listFromTop).toBe(true);
    // A visit that names no game keeps what the last left.
    const keptAgain: PastGamesKept = { filter: "won", query: "x", listTop: 90, selectedId: "old" };
    new PastGamesState({}, keptAgain);
    expect(keptAgain).toEqual({ filter: "won", query: "x", listTop: 90, selectedId: "old" });
  });

  it("hands the details' actions, the file button and the export to the actions", () => {
    const s = setup([row("g")]);
    s.flow.heard({ type: "action", id: "g", action: "watch" });
    s.flow.heard({ type: "open-file" });
    s.flow.heard({ type: "export-tracker" });
    expect(h.calls).toEqual(["act:g:watch", "open-file", "export-tracker"]);
  });

  it("an action that began before Back stands down: it says and sets nothing", () => {
    const s = setup();
    const visit = h.host!.visit();
    expect(h.host!.current(visit)).toBe(true);
    s.flow.back();
    expect(h.host!.current(visit)).toBe(false);
    h.host!.setBusy({ id: "g", action: "share" }, visit);
    h.host!.sayIn(visit, "late");
    expect(s.st.busy).toBeNull();
    expect(s.st.status).toBeNull();
  });

  it("says something at the foot for a while, and takes it down again", () => {
    const s = setup();
    const visit = h.host!.visit();
    h.host!.sayIn(visit, "Link copied", 4000);
    expect(s.st.status?.text).toBe("Link copied");
    s.timers.shift()!();
    expect(s.st.status).toBeNull();
    // A newer saying is not taken down by an older one's timer.
    h.host!.sayIn(visit, "one");
    h.host!.sayIn(visit, "two");
    s.timers.shift()!();
    expect(s.st.status?.text).toBe("two");
  });

  it("a hold on a picture opens the card's Inspect over the screen", () => {
    const s = setup();
    s.flow.inspect("01001", undefined);
    expect(s.launch).toHaveBeenCalledWith(SCENES.inspect, { card: { cardId: "01001", face: { kind: "hero" } } });
  });

  it("scrolls the details while the ring is on their actions or a popup is up, else the list", () => {
    const s = setup();
    expect(s.flow.activeScroller()).toBe(s.listScroller);
    s.flow.focusChanged("action:share");
    expect(s.flow.activeScroller()).toBeNull();
    s.flow.focusChanged("game:g");
    s.st.popupOpen = true;
    expect(s.flow.activeScroller()).toBeNull();
  });
});

describe("PastGamesFlow: games moved to a deck (#1827)", () => {
  const settle = async (): Promise<void> => {
    for (let i = 0; i < 6; i++) await Promise.resolve();
  };
  const named = (s: ReturnType<typeof setup>) => {
    vi.mocked(buildPastGamesPage).mockReturnValue({ rows: [], records: new Map() } as never);
    s.flow.build({ width: 1440, height: 980 }, {} as never, {} as never, { pad: false, steam: false });
    return vi.mocked(buildPastGamesPage).mock.lastCall![0].assignedDeck;
  };

  it("draws no list until the decks' names are in, so a search kept for one still finds the picked game", async () => {
    Object.assign(moved, { any: true, reads: [] });
    const s = setup();
    s.flow.loaded([]);
    await settle();
    expect(s.st.saves).toBeNull();
    const names = () => undefined;
    moved.reads[0]!(names);
    await settle();
    expect(s.st.saves).toEqual([]);
    expect(named(s)).toBe(names);
    moved.any = false;
  });

  it.each([
    ["both wait for names", true],
    ["the newer one waits for none", false],
  ])("shows the newest list of two still arriving, when %s", async (_, waits) => {
    Object.assign(moved, { any: true, reads: [] });
    const s = setup();
    const older = [{ id: "older" }] as never;
    const newer = [{ id: "newer" }] as never;
    s.flow.loaded(older);
    moved.any = waits;
    s.flow.loaded(newer);
    // The newer names answer first, the older ones last.
    moved.reads[1]?.(undefined);
    await settle();
    moved.reads[0]!(undefined);
    await settle();
    expect(s.st.saves).toBe(newer);
    moved.any = false;
  });

  it("reads the names again when asked, and an older read answering late writes nothing", async () => {
    Object.assign(moved, { any: false, reads: [] });
    const s = setup();
    const first = s.flow.refreshNames();
    const second = s.flow.refreshNames();
    const old = () => undefined;
    const latest = () => undefined;
    moved.reads[1]!(latest);
    moved.reads[0]!(old);
    await Promise.all([first, second]);
    expect(named(s)).toBe(latest);
    // Every move undone or its pack gone: the rows go back to their own names.
    const third = s.flow.refreshNames();
    moved.reads[2]!(undefined);
    await third;
    expect(named(s)).toBeUndefined();
  });
});
