// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-picker-controls.js";
import { stopKeys } from "../../../seats/mc-seats-filters/__tests__/kit.js";
import type { McPickerControls } from "../McPickerControls.js";
import type { PickerControlsModel, RoomPickerEvent } from "../../room-deck-picker.types.js";

afterEach(() => document.body.replaceChildren());

const model = (over: Partial<PickerControlsModel> = {}): PickerControlsModel => ({
  search: "wasp",
  searchPlaceholder: "Search your decks",
  clearLabel: "Clear",
  view: "grid",
  gridLabel: "Grid",
  listLabel: "List",
  buildLabel: "Build a deck",
  importLabel: "Import from MarvelCDB",
  importOpen: false,
  importText: "",
  importPlaceholder: "Paste a link",
  importGoLabel: "Import",
  importBusy: false,
  ...over,
});

async function mount(m: PickerControlsModel): Promise<McPickerControls> {
  const el = document.createElement("mc-picker-controls");
  el.model = m;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const stops = (el: McPickerControls): string[] => stopKeys(el);

describe("mc-picker-controls", () => {
  it("keeps the stop names, in the order the pad walks them", async () => {
    expect(stops(await mount(model()))).toEqual(["search", "view:grid", "view:list", "build", "import"]);
  });

  it("shows the import row only while it is open, and the taken text in both fields", async () => {
    const el = await mount(model({ importOpen: true, importText: "https://marvelcdb.com/decklist/view/1" }));
    expect(stops(el)).toEqual(["search", "view:grid", "view:list", "build", "import", "import-field", "import-go"]);
    const bars = [...el.shadowRoot!.querySelectorAll("mc-search-bar")];
    expect(bars.map((bar) => bar.field!.value)).toEqual(["wasp", "https://marvelcdb.com/decklist/view/1"]);
  });

  it("turns a chip's press into the one typed event", async () => {
    const el = await mount(model({ importOpen: true }));
    const heard: RoomPickerEvent[] = [];
    el.addEventListener("mc-room-picker", (event) => heard.push((event as CustomEvent<RoomPickerEvent>).detail));
    for (const key of ["view:list", "build", "import", "import-go"]) {
      el.shadowRoot!.querySelector<HTMLElement>(`[data-stop="${key}"]`)!.click();
    }
    expect(heard).toEqual([
      { type: "view", mode: "list" },
      { type: "build" },
      { type: "import-toggle" },
      { type: "import-go" },
    ]);
  });

  it("is two search bars: the list search and, while Import is open, the link field that keeps its caret", async () => {
    const el = await mount(model({ importOpen: true }));
    const [list, link] = [...el.shadowRoot!.querySelectorAll("mc-search-bar")];
    expect([list!.searchStop, list!.escapeClears, list!.keepFocus, list!.maxLength]).toEqual([
      "search",
      true,
      false,
      80,
    ]);
    expect([link!.searchStop, link!.escapeClears, link!.keepFocus, link!.maxLength, link!.debounce]).toEqual([
      "import-field",
      true,
      true,
      200,
      0,
    ]);
  });

  it("marks the chosen view and dims Import while it is busy", async () => {
    const el = await mount(model({ view: "list", importOpen: true, importBusy: true, importGoLabel: "Importing" }));
    expect(el.shadowRoot!.querySelector('[data-stop="view:list"]')!.hasAttribute("selected")).toBe(true);
    expect(el.shadowRoot!.querySelector('[data-stop="view:grid"]')!.hasAttribute("selected")).toBe(false);
    expect(el.shadowRoot!.querySelector('[data-stop="import-go"]')!.hasAttribute("disabled")).toBe(true);
  });
});
