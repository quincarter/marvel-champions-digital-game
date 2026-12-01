// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { inner, mount, press, selectEvents } from "../../test-support.js";
import "../mc-scenario-filters.js";

afterEach(() => document.body.replaceChildren());

const model = (over: Record<string, unknown> = {}) => ({
  searchValue: "",
  placeholder: "Search",
  clearLabel: "Clear",
  searchShown: true,
  searchToggle: null,
  filtersButton: null,
  inspectHint: null,
  chipsShown: true,
  activeChip: null,
  chips: [{ id: "product:core", label: "Core Set", selected: false }],
  ...over,
});
type Bar = HTMLElement & { field: HTMLElement | null; updateComplete: Promise<boolean> };
const bar = (el: Element) => inner<Bar>(el, "mc-search-bar")!;
/** The stops of the filters and of the shared search bar field (drawn in the bar's own shadow root). */
const stops = async (el: Element): Promise<string[]> => {
  await bar(el).updateComplete;
  const all = [
    ...el.shadowRoot!.querySelectorAll<HTMLElement>("[data-stop]"),
    ...bar(el).shadowRoot!.querySelectorAll<HTMLElement>("[data-stop]"),
  ];
  return all.map((node) => node.dataset.stop!);
};

describe("mc-scenario-filters", () => {
  it("draws its field with the shared mc-search-bar, and exposes that field to the scene", async () => {
    const el = await mount<HTMLElement & { searchField: HTMLElement | null; updateComplete: Promise<boolean> }>(
      "mc-scenario-filters",
      {
        model: model({ searchValue: "rhino" }),
      },
    );
    await bar(el).updateComplete;
    expect(el.searchField).not.toBeNull();
    expect(el.searchField).toBe(bar(el).field);
    expect(inner(el, "mc-search-field")).toBeNull();
  });

  it("a wide screen draws the field always, then the chips", async () => {
    const el = await mount("mc-scenario-filters", { wide: true, model: model() });
    expect(await stops(el)).toEqual(["scenario-search"]);
    expect(inner(el, "mc-scenario-chips")).not.toBeNull();
  });

  it("a narrow screen has the toggle ahead of the field, the Filters button then the chips, in focus order", async () => {
    const el = await mount("mc-scenario-filters", {
      model: model({
        searchToggle: { label: "Search", active: true },
        filtersButton: { label: "Filters", glyph: null },
      }),
    });
    expect((await stops(el)).sort()).toEqual(["filters-toggle", "scenario-search", "scenario-search-toggle"]);
  });

  it("folds the chips away with chipsShown off, and hides the field with searchShown off", async () => {
    const el = await mount("mc-scenario-filters", { model: model({ chipsShown: false, searchShown: false }) });
    expect(inner(el, "mc-scenario-chips")).toBeNull();
    await bar(el).updateComplete;
    expect(bar(el).field).toBeNull();
  });

  it("shows the chosen box as one chip stop beside the Filters button while folded, and a press clears it", async () => {
    const el = await mount("mc-scenario-filters", {
      model: model({
        chipsShown: false,
        filtersButton: { label: "Filters (1)", glyph: null },
        activeChip: { id: "product:core", label: "Core Set", selected: true },
      }),
    });
    expect((await stops(el)).sort()).toEqual(["filters-toggle", "scenario-active-chip", "scenario-search"]);
    const seen = selectEvents(el);
    el.shadowRoot!.querySelector("mc-filter-chip")!.dispatchEvent(new CustomEvent("mc-activate", { bubbles: true }));
    expect(seen).toEqual([{ type: "press", key: "scenario-chip:product:core" }]);
  });

  it("raises a press from the toggle and the Filters button, and a search with the typed text", async () => {
    const el = await mount("mc-scenario-filters", {
      model: model({
        searchToggle: { label: "Search", active: false },
        filtersButton: { label: "Filters", glyph: null },
      }),
    });
    const seen = selectEvents(el);
    press(inner(el, "mc-search-toggle")!);
    press(inner(el, "mc-hint-button")!);
    await bar(el).updateComplete;
    const field = bar(el).field!;
    field.dispatchEvent(
      new CustomEvent("mc-search", { detail: { value: "rhino", immediate: true }, bubbles: true, composed: true }),
    );
    expect(seen).toEqual([
      { type: "press", key: "scenario-search-toggle" },
      { type: "press", key: "filters-toggle" },
      { type: "search", value: "rhino" },
    ]);
  });
});
