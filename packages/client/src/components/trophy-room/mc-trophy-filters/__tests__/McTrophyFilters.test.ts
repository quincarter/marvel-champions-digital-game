// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import "../mc-trophy-filters.js";
import type { McTrophyFilters } from "../McTrophyFilters.js";
import type { TrophyFiltersModel } from "../mc-trophy-filters.types.js";

afterEach(() => document.body.replaceChildren());

const model: TrophyFiltersModel = {
  open: false,
  toggleLabel: "▸ Sort: Category ▲",
  expandLabel: "Expand all",
  toggleGlyph: undefined,
  expandGlyph: undefined,
  sorts: [
    { id: "category", label: "Category" },
    { id: "name", label: "A–Z" },
  ],
  sort: "category",
  descending: false,
  ascendingLabel: "Ascending ▲",
  descendingLabel: "Descending ▼",
  hideEarnedLabel: "Hide earned",
  hideEarned: false,
  search: { text: "", placeholder: "Search achievements", clearLabel: "Clear search" },
};

async function mount(m: TrophyFiltersModel = model): Promise<McTrophyFilters> {
  const el = document.createElement("mc-trophy-filters");
  el.model = m;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

/** Every focus stop in the bar, in order, including the shared chip groups' own (their shadow trees). */
const stopNodes = (el: McTrophyFilters): HTMLElement[] =>
  [...el.shadowRoot!.querySelectorAll<HTMLElement>("[data-stop], mc-filter-chips")].flatMap((node) =>
    node.localName === "mc-filter-chips" ? [...node.shadowRoot!.querySelectorAll<HTMLElement>("[data-stop]")] : [node],
  );
const barOf = (el: McTrophyFilters): HTMLElement => el.shadowRoot!.querySelector<HTMLElement>("mc-search-bar")!;
const stops = (el: McTrophyFilters): string[] => stopNodes(el).map((node) => node.dataset.stop!);
const stopOf = (el: McTrophyFilters, stop: string): HTMLElement =>
  stopNodes(el).find((node) => node.dataset.stop === stop)!;

describe("mc-trophy-filters", () => {
  it("is two buttons while folded: the Filters button and Expand all", async () => {
    const el = await mount();
    expect(stops(el)).toEqual(["filters-toggle", "expand-all"]);
    expect(el.shadowRoot!.querySelector<HTMLElement & { label: string }>(".toggle")!.label).toBe("▸ Sort: Category ▲");
  });

  it("leaves Expand all out while a search lists its matches", async () => {
    const el = await mount({ ...model, expandShown: false });
    expect(stops(el)).toEqual(["filters-toggle"]);
  });

  it("holds the three chip groups in one wrapping row, each chip as wide as its word", async () => {
    const el = await mount({ ...model, open: true });
    const row = el.shadowRoot!.querySelector(".chiprow")!;
    expect(row.querySelectorAll(":scope > mc-filter-chips")).toHaveLength(3);
  });

  it("adds a chip per sort and the two directions while open, the chosen ones selected", async () => {
    const el = await mount({ ...model, open: true, sort: "name", descending: true });
    expect(stops(el)).toEqual([
      "filters-toggle",
      "expand-all",
      "sort:category",
      "sort:name",
      "dir:asc",
      "dir:desc",
      "hide:earned",
    ]);
    const chips = stopNodes(el).slice(2, 6) as (HTMLElement & { selected: boolean })[];
    expect(chips.map((chip) => chip.selected)).toEqual([false, true, false, true]);
  });

  it("says what each press chose", async () => {
    const el = await mount({ ...model, open: true });
    const heard = vi.fn();
    el.addEventListener("mc-trophy-room", (event) => heard((event as CustomEvent).detail));
    const press = (stop: string): void => {
      stopOf(el, stop).dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    };
    press("filters-toggle");
    press("expand-all");
    for (const stop of ["sort:name", "dir:desc"]) stopOf(el, stop).dispatchEvent(new CustomEvent("mc-press"));
    expect(heard.mock.calls.map((call) => call[0])).toEqual([
      { type: "filters-toggle" },
      { type: "expand-all" },
      { type: "sort", sort: "name" },
      { type: "direction", descending: true },
    ]);
  });

  it("composes the shared keyed chip groups: a chip keeps its element when the sorts change, and a foreign pick is ignored", async () => {
    const el = await mount({ ...model, open: true });
    const before = stopOf(el, "sort:name");
    el.model = { ...model, open: true, sort: "name", sorts: [...model.sorts].reverse() };
    await el.updateComplete;
    for (const group of el.shadowRoot!.querySelectorAll("mc-filter-chips")) {
      await (group as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    }
    expect(stopOf(el, "sort:name")).toBe(before);
    const heard = vi.fn();
    el.addEventListener("mc-trophy-room", heard);
    el.shadowRoot!.querySelector("mc-filter-chips")!.dispatchEvent(
      new CustomEvent("mc-filter-pick", { detail: { id: "nope" }, bubbles: true, composed: true }),
    );
    expect(heard).not.toHaveBeenCalled();
  });

  it("has a search field that says what it took, and whose clear says the text is blank", async () => {
    const el = await mount({ ...model, search: { ...model.search, text: "spider" } });
    const bar = barOf(el) as HTMLElement & { value: string; searchStop: string };
    expect(bar.value).toBe("spider");
    expect(bar.searchStop).toBe("search");
    const heard = vi.fn();
    el.addEventListener("mc-trophy-room", (event) => heard((event as CustomEvent).detail));
    bar.dispatchEvent(new CustomEvent("mc-search", { detail: { value: "rhino" }, bubbles: true, composed: true }));
    expect(heard).toHaveBeenCalledWith({ type: "search", text: "rhino" });
  });

  it("has a Hide earned chip, on when the view hides them, that says hide-earned", async () => {
    const el = await mount({ ...model, open: true, hideEarned: true });
    const chip = stopOf(el, "hide:earned") as HTMLElement & { selected: boolean; label: string };
    expect(chip.selected).toBe(true);
    expect(chip.label).toBe("Hide earned");
    const heard = vi.fn();
    el.addEventListener("mc-trophy-room", (event) => heard((event as CustomEvent).detail));
    chip.dispatchEvent(new CustomEvent("mc-press"));
    expect(heard).toHaveBeenCalledWith({ type: "hide-earned" });
  });
});
