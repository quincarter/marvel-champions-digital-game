import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TableLayout, TableLayoutEntry } from "../../table-layouts/table-layout.js";
import { LayoutPick, layoutPicksLanded } from "./layout-pick.js";

const app = vi.hoisted(() => ({ settings: { tableLayout: "a" } }));
vi.mock("../../session.js", () => ({ appSession: () => app }));

const loads = vi.hoisted(() => new Map<string, () => Promise<unknown>>());
vi.mock("../../table-layouts/index.js", async (original) => ({
  ...(await original<typeof import("../../table-layouts/index.js")>()),
  tableLayoutEntry: (id: string) => ({ id, load: loads.get(id)! }) as unknown as TableLayoutEntry,
}));

const there = async () => ({}) as TableLayout;
const offline = () => Promise.reject(new Error("offline"));

beforeEach(() => {
  app.settings = { tableLayout: "a" };
  loads.clear();
});

describe("picking a layout", () => {
  it("keeps the choice and says so when the layout cannot be fetched, and takes the same pick again later", async () => {
    const changed = vi.fn();
    const layout = new LayoutPick(changed);
    loads.set("b", offline);
    await layout.pick("b");
    expect(app.settings.tableLayout).toBe("a");
    expect(layout.note).toBeTruthy();
    expect(changed).toHaveBeenCalledTimes(1);

    loads.set("b", there);
    await layout.pick("b");
    expect(app.settings.tableLayout).toBe("b");
    expect(layout.note).toBeNull();
  });

  it("asks for the switch again when the saved layout is picked, which may not be the one on the table", async () => {
    loads.set("a", there);
    const before = layoutPicksLanded();
    await new LayoutPick(() => {}).pick("a");
    expect(layoutPicksLanded()).toBe(before + 1);
    loads.set("a", offline);
    await new LayoutPick(() => {}).pick("a");
    expect(layoutPicksLanded()).toBe(before + 1);
  });

  it("lets the later of two picks stand, whichever is fetched first and wherever each was made", async () => {
    let arrive = (): void => {};
    loads.set("slow", () => new Promise((resolve) => (arrive = () => resolve({}))));
    loads.set("fast", there);
    const slow = new LayoutPick(() => {}).pick("slow");
    await new LayoutPick(() => {}).pick("fast");
    arrive();
    await slow;
    expect(app.settings.tableLayout).toBe("fast");
  });

  it("says that a slow download is under way, in place of an older failure, until something else is picked", async () => {
    const layout = new LayoutPick(() => {});
    loads.set("b", offline);
    await layout.pick("b");
    const failed = layout.note;
    vi.useFakeTimers();
    let arrive = (): void => {};
    loads.set("b", () => new Promise((resolve) => (arrive = () => resolve({}))));
    const picking = layout.pick("b");
    vi.advanceTimersByTime(1000);
    vi.useRealTimers();
    expect(layout.note).toBeTruthy();
    expect(layout.note).not.toBe(failed);
    loads.set("a", there);
    await layout.pick("a");
    expect(layout.note).toBeNull();
    arrive();
    await picking;
    expect(app.settings.tableLayout).toBe("a");
  });

  it("forgets a failed pick once another device has changed the layout", async () => {
    const layout = new LayoutPick(() => {});
    loads.set("b", offline);
    await layout.pick("b");
    app.settings = { tableLayout: "c" };
    expect(layout.note).toBeNull();
  });
});
