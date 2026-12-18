// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "../../../views/seats/mc-seats-page/mc-seats-page.js";
import type { McSeatsPage } from "../../../views/seats/mc-seats-page/McSeatsPage.js";
import { collectStops, focusStopsOf } from "../../../dom/element-stops.js";
import type { SeatsPageModel } from "../../../components/seats/seats.types.js";
import { sheetStopsOf, tinkererStopsOf } from "../../../views/seats/mc-seats-route/seats-route-focus.js";

afterEach(() => document.body.replaceChildren());

const rect = () => ({ x: 0, y: 0, width: 10, height: 10 });

const model = (): SeatsPageModel => ({
  header: { backLabel: "Back", title: "Take your seats", step: "STEP 2 OF 4" },
  seats: [0, 1, 2, 3].map((index) => ({
    index,
    deckId: null,
    frame: index === 0 ? ("activeEmpty" as const) : ("empty" as const),
    label: `SEAT ${index + 1}`,
    name: null,
    meta: null,
    empty: "Empty",
    picture: null,
    clearLabel: null,
  })),
  pairs: [],
  summary: null,
  filters: {
    searchToggle: null,
    filtersButton: null,
    search: { visible: false, text: "", placeholder: "" },
    chips: [],
    rail: false,
    buttons: [],
    tip: null,
    tipChipId: null,
  },
  roster: {
    mode: "shelves",
    shelves: [],
    drillBack: null,
    emptyText: null,
    clearLabel: "Clear",
    previousLabel: "Previous",
    nextLabel: "Next",
    pagingHintShelf: null,
  },
  detail: { hero: null, seatNote: null, emptyText: "", insights: [] },
  footer: { deckCheckLabel: "Deck check", playLabel: "Play", playBlocked: null, deckCheckBlocked: null },
  decks: {
    title: "Pick a deck",
    subtitle: "2 decks",
    backLabel: "Back",
    decks: [],
  },
  wide: true,
});

describe("the route while the Pick a deck sheet is up", () => {
  it("has the sheet's Back and never the header's, so two stops never share the key `back`", async () => {
    const page = document.createElement("mc-seats-page") as McSeatsPage;
    page.model = model();
    document.body.append(page);
    await page.updateComplete;
    const sheet = page.shadowRoot!.querySelector<HTMLElement>("mc-hero-decks-sheet")!;
    await (sheet as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    const header = page.shadowRoot!.querySelector("mc-top-bar")!;
    await (header as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    // Read from the whole page, the first `back` is the header's: that is why the page reads the sheet alone.
    const pageBacks = collectStops(page).filter((stop) => stop.key === "back");
    expect(pageBacks.length).toBe(2);
    const whole = focusStopsOf(page, rect);
    // A page-wide read names no stop for a key two visible controls share (neither is picked by order).
    expect(whole.has("back")).toBe(false);
    const route = sheetStopsOf(sheet);
    expect(route.order.filter((key) => key === "back")).toEqual(["back"]);
    expect(route.order.some((key) => key.startsWith("seat:") || key === "play")).toBe(false);
    expect(collectStops(sheet).filter((stop) => stop.key === "back")).toHaveLength(1);
    // The sheet's Back is the one in the sheet, not the header's.
    expect(route.stops.find((stop) => stop.id === "back")).toBeDefined();
    expect(sheet.shadowRoot!.querySelector('[data-stop="back"]')).not.toBeNull();
    expect(header.shadowRoot!.querySelector('[data-stop="back"]')).not.toBeNull();
  });
});

describe("the route while the Tinkerer sheet is up (#1558)", () => {
  it("walks its three choices then its Back, and nothing of the page under it", async () => {
    const page = document.createElement("mc-seats-page") as McSeatsPage;
    page.model = {
      ...model(),
      decks: null,
      tinkerer: {
        title: "Tinkerer",
        message: "The randomizer picked Storm in Protection, but you don't have a deck for that yet.",
        stamps: [],
        // Given out of the pad's order: the route walks them in its own.
        choices: [
          { choice: "import", label: "Import deck" },
          { choice: "create", label: "Create deck" },
          { choice: "reroll", label: "Reroll" },
        ],
        backLabel: "Back",
      },
    };
    document.body.append(page);
    await page.updateComplete;
    const sheet = page.shadowRoot!.querySelector<HTMLElement>("mc-tinkerer-sheet")!;
    await (sheet as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    const route = tinkererStopsOf(sheet);
    expect(route.order).toEqual(["tinkerer-create", "tinkerer-import", "tinkerer-reroll", "tinkerer-close"]);
    expect(route.stops.map((stop) => stop.id).some((key) => key === "back" || key.startsWith("seat:"))).toBe(false);
  });
});
