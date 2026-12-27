import { afterEach, describe, expect, it } from "vitest";
import { resolveAnchor } from "../view/guide-anchor.js";
import type { Rect } from "../view/layout.js";
import { peekTopClear } from "../view/peek-banner.js";
import { boardLayout } from "./board-layout.js";
import { chooseTableLayout, currentTableLayout, DEFAULT_TABLE_LAYOUT_ID } from "./index.js";
import type { TableLayout, TableLayoutEntry } from "./table-layout.js";

const PHONE: Rect = { x: 0, y: 0, width: 375, height: 667 };
const DESKTOP: Rect = { x: 0, y: 0, width: 1440, height: 900 };
const classic = currentTableLayout();

/** A layout that shows every zone at once at any size: Classic's long table, on a phone too. */
const untabbed: TableLayout = {
  tabbed: () => false,
  place: (input) => classic.place({ ...input, formFactor: "desktop" }),
};
const entry = (id: string, load: TableLayoutEntry["load"]): TableLayoutEntry => ({ id, load });

afterEach(() => chooseTableLayout(DEFAULT_TABLE_LAYOUT_ID));

describe("choosing a table layout", () => {
  it("puts the picked one in use", async () => {
    expect(await chooseTableLayout("open", [entry("open", async () => untabbed)])).toBe("open");
    expect(currentTableLayout()).toBe(untabbed);
  });

  it.each([["a layout since removed"], [undefined], [null], [7]])("comes to Classic for %s", async (saved) => {
    await chooseTableLayout("open", [entry("open", async () => untabbed)]);
    expect(await chooseTableLayout(saved)).toBe(DEFAULT_TABLE_LAYOUT_ID);
    expect(currentTableLayout()).toBe(classic);
  });

  it("comes to Classic when the layout's code cannot be fetched, as on a device that is offline", async () => {
    const offline = entry("open", () => Promise.reject(new Error("Failed to fetch dynamically imported module")));
    expect(await chooseTableLayout("open", [offline])).toBe(DEFAULT_TABLE_LAYOUT_ID);
    expect(currentTableLayout()).toBe(classic);
  });

  it("keeps the later of two picks, whichever loads first", async () => {
    let arrive = (_layout: TableLayout): void => {};
    const slow = entry("slow", () => new Promise((resolve) => (arrive = resolve)));
    const first = chooseTableLayout("slow", [slow]);
    await chooseTableLayout(DEFAULT_TABLE_LAYOUT_ID);
    arrive(untabbed);
    await first;
    expect(currentTableLayout()).toBe(classic);
  });
});

describe("a small screen without tabs", () => {
  it("is still a small screen, and Classic's tabs are its own", async () => {
    expect(boardLayout(PHONE, { playerCount: 1 })).toMatchObject({ smallScreen: true, tabbed: true, activeTab: "me" });
    expect(boardLayout(DESKTOP, { playerCount: 1 })).toMatchObject({ smallScreen: false, tabbed: false });
    await chooseTableLayout("open", [entry("open", async () => untabbed)]);
    expect(boardLayout(PHONE, { playerCount: 1 })).toMatchObject({ smallScreen: true, tabbed: false, activeTab: null });
  });

  it("leaves no room for a tab rail above a banner", async () => {
    const withRail = peekTopClear("phone");
    await chooseTableLayout("open", [entry("open", async () => untabbed)]);
    expect(peekTopClear("phone")).toBeLessThan(withRail);
  });

  it("has a lesson point at the zone where it is, with no tab to switch to", async () => {
    const anchor = { kind: "zone", id: "villain" } as const;
    const frame = { cardRects: new Map(), focusRects: new Map(), instanceOfCode: () => null };
    const options = { playerCount: 1, activeTab: "me" } as const;
    expect(resolveAnchor(anchor, PHONE, options, frame)?.tab).toBe("enemies");
    await chooseTableLayout("open", [entry("open", async () => untabbed)]);
    expect(resolveAnchor(anchor, PHONE, options, frame)).toEqual({
      rect: boardLayout(PHONE, options).zones.enemies,
      tab: null,
    });
  });
});
