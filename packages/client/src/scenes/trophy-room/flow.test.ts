import { describe, expect, it, vi } from "vitest";
import { SCENES } from "../keys.js";
import { TrophyRoomState, TrophyRoomStore } from "../../shared/stores/trophy-room.store.js";
import type { TrophyRow } from "../../view/trophy-room-model.js";
import { TrophyRoomFlow } from "./flow.js";

// The page model reads the saved progress and draws through the UI kit; nothing here draws.
vi.mock("./trophy-room-page-model.js", () => ({ allExpanded: () => false, buildTrophyRoomPage: vi.fn() }));
vi.mock("../../platform/trophy-room-view.js", () => ({
  trophyRoomView: () => ({ sort: "category", descending: false, expanded: new Set(), hideEarned: false }),
  rememberTrophyRoomView: vi.fn(),
}));

const section = (id: string): TrophyRow => ({ kind: "section", id }) as unknown as TrophyRow;
const achievement = (id: string): TrophyRow => ({ kind: "achievement", id }) as unknown as TrophyRow;

function setup(rows: readonly TrophyRow[] = []) {
  const st = new TrophyRoomState();
  st.rows = rows;
  const store = new TrophyRoomStore(st);
  const changed = vi.spyOn(store, "changed");
  const leave = vi.fn();
  let focused: string | null = null;
  const focusKey = vi.fn((key: string) => (focused = key));
  let draw: (drawn: boolean) => void = () => undefined;
  const afterDraw = vi.fn(() => new Promise<boolean>((resolve) => (draw = resolve)));
  const search = { request: vi.fn(), sync: vi.fn(), ids: null, rankedFor: null };
  const resetScroll = vi.fn();
  const flow = new TrophyRoomFlow({
    host: { leave } as never,
    store,
    search,
    focus: { focused: () => focused, focusKey },
    afterDraw,
    resetScroll,
  });
  return {
    flow,
    resetScroll,
    search,
    st,
    changed,
    leave,
    focusKey,
    focus: (key: string | null) => (focused = key),
    drawn: (value = true) => draw(value),
  };
}

const flush = async (): Promise<void> => {
  for (let i = 0; i < 3; i++) await Promise.resolve();
};

describe("TrophyRoomFlow", () => {
  it("Back and B leave for the Title; with a sheet up, B closes the sheet first", () => {
    const s = setup([achievement("first-win")]);
    s.flow.heard({ type: "achievement", id: "first-win" });
    expect(s.flow.sheetOpen).toBe(true);
    s.flow.cancel();
    expect(s.flow.sheetOpen).toBe(false);
    expect(s.leave).not.toHaveBeenCalled();
    s.flow.cancel();
    expect(s.leave).toHaveBeenCalledWith(SCENES.title);
  });

  it("Your stats opens the Stats screen from here, but not while a sheet is up", () => {
    const s = setup();
    s.flow.heard({ type: "achievement", id: "x" });
    s.flow.openStats();
    expect(s.leave).not.toHaveBeenCalled();
    s.flow.closeSheet();
    s.flow.heard({ type: "stats" });
    expect(s.leave).toHaveBeenCalledWith(SCENES.playerStats, { from: SCENES.trophyRoom });
  });

  it("gives focus back to the row a sheet was opened from, once the draw without the sheet has settled", async () => {
    const s = setup([achievement("a")]);
    s.focus("row:a");
    s.flow.heard({ type: "achievement", id: "a" });
    s.flow.closeSheet();
    expect(s.focusKey).not.toHaveBeenCalled();
    s.drawn();
    await flush();
    expect(s.focusKey).toHaveBeenCalledWith("row:a");
  });

  it("a sheet opened by a tap gives no focus back, and a page gone before the draw moves none", async () => {
    const tapped = setup([achievement("a")]);
    tapped.flow.heard({ type: "achievement", id: "a" });
    tapped.flow.closeSheet();
    tapped.drawn();
    await flush();
    expect(tapped.focusKey).not.toHaveBeenCalled();
    const gone = setup([achievement("a")]);
    gone.focus("row:a");
    gone.flow.heard({ type: "achievement", id: "a" });
    gone.flow.closeSheet();
    gone.drawn(false);
    await flush();
    expect(gone.focusKey).not.toHaveBeenCalled();
  });

  it("Y folds the filters and R3 opens every family, and neither does anything under a sheet", () => {
    const s = setup();
    expect(s.flow.inspect()).toBe(true);
    expect(s.st.filtersOpen).toBe(true);
    s.flow.expand();
    expect(s.st.view.expanded.size).toBeGreaterThan(0);
    s.flow.heard({ type: "achievement", id: "x" });
    s.flow.inspect();
    expect(s.st.filtersOpen).toBe(true);
  });

  it("R3 expands nothing while a search lists its matches; punctuation alone is no search", () => {
    const s = setup();
    s.flow.heard({ type: "search", text: "rhin" });
    s.flow.expand();
    expect(s.st.view.expanded.size).toBe(0);
    s.flow.heard({ type: "search", text: " ?! " });
    s.flow.expand();
    expect(s.st.view.expanded.size).toBeGreaterThan(0);
  });

  it("LB / RB jump between the family headings and Home / End reach the first and last row", () => {
    const s = setup([section("wins"), achievement("a"), section("heroes"), achievement("b")]);
    s.flow.jumpFamily(1);
    expect(s.focusKey).toHaveBeenLastCalledWith("sec:wins");
    s.flow.jumpFamily(1);
    expect(s.focusKey).toHaveBeenLastCalledWith("sec:heroes");
    s.flow.homeEnd("end");
    expect(s.focusKey).toHaveBeenLastCalledWith("row:b");
    s.flow.homeEnd("home");
    expect(s.focusKey).toHaveBeenLastCalledWith("sec:wins");
  });

  it("remembers the row last focused, for the sheet's Close to come back to", () => {
    const s = setup();
    s.flow.focusChanged("row:a");
    s.flow.focusChanged("stats");
    expect(s.st.lastRow).toBe("row:a");
  });

  it("Hide earned flips the kept view; a new search text resets the scroll and draws once, the same text not at all", () => {
    const s = setup();
    s.flow.heard({ type: "hide-earned" });
    expect(s.st.view.hideEarned).toBe(true);
    expect(s.resetScroll).not.toHaveBeenCalled();
    s.changed.mockClear();
    s.flow.heard({ type: "search", text: "rhino" });
    expect(s.st.query).toBe("rhino");
    expect(s.changed).toHaveBeenCalledTimes(1);
    s.flow.heard({ type: "search", text: "rhino" });
    expect(s.changed).toHaveBeenCalledTimes(1);
    expect(s.resetScroll).toHaveBeenCalledTimes(1);
  });

  it("hands each new search text to the search worker once, and not the same text again", () => {
    const s = setup();
    s.flow.heard({ type: "search", text: "rhino" });
    s.flow.heard({ type: "search", text: "rhino" });
    s.flow.heard({ type: "search", text: "" });
    expect(s.search.request.mock.calls).toEqual([["rhino"], [""]]);
  });
});
