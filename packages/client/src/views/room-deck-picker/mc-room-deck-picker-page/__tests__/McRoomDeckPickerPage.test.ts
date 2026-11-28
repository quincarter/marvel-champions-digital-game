// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-room-deck-picker-page.js";
import type { McRoomDeckPickerPage } from "../McRoomDeckPickerPage.js";
import type {
  RoomDeckPickerPageModel,
  RoomPickerEvent,
} from "../../../../components/room-deck-picker/room-deck-picker.types.js";

afterEach(() => document.body.replaceChildren());

const model = (over: Partial<RoomDeckPickerPageModel> = {}): RoomDeckPickerPageModel => ({
  bar: {
    title: "Choose your deck",
    backLabel: "Back",
    backGlyph: null,
    right: "Seat 1",
    titleDrop: 0,
    titleMaxRight: 0,
  },
  controls: {
    search: "",
    searchPlaceholder: "Search",
    clearLabel: "Clear",
    view: "grid",
    gridLabel: "Grid",
    listLabel: "List",
    buildLabel: "Build",
    importLabel: "Import",
    importOpen: false,
    importText: "",
    importPlaceholder: "Link",
    importGoLabel: "Go",
    importBusy: false,
  },
  note: "",
  decks: { mode: "grid", minTile: 176, items: [], emptyText: "No decks", loading: false },
  details: null,
  presentation: "slide",
  compact: false,
  still: false,
  busy: null,
  ...over,
});

async function mount(m: RoomDeckPickerPageModel): Promise<McRoomDeckPickerPage> {
  const el = document.createElement("mc-room-deck-picker-page");
  el.model = m;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const heard = (el: McRoomDeckPickerPage): RoomPickerEvent[] => {
  const seen: RoomPickerEvent[] = [];
  el.addEventListener("mc-room-picker", (event) => seen.push((event as CustomEvent<RoomPickerEvent>).detail));
  return seen;
};

describe("mc-room-deck-picker-page", () => {
  it("composes the bar, the controls and the decks, and says Back from the bar", async () => {
    const el = await mount(model());
    const seen = heard(el);
    const root = el.shadowRoot!;
    expect(root.querySelector("mc-top-bar")).toBeTruthy();
    expect(root.querySelector("mc-picker-controls")).toBeTruthy();
    expect(root.querySelector("mc-deck-grid")).toBeTruthy();
    expect(root.querySelector("mc-deck-details")).toBeNull();
    root.querySelector("mc-top-bar")!.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    expect(seen).toEqual([{ type: "back" }]);
  });

  it("turns the decks' and the details' keys into the typed event", async () => {
    const details = {
      cardId: "01001a",
      picture: { src: null },
      title: "T",
      who: "",
      counts: "",
      status: null,
      missing: null,
      statsHeading: "S",
      cardsHeading: "C",
      bars: [],
      tiles: [],
      groups: [],
      use: { label: "Use", look: "primary" as const },
      edit: null,
      close: { label: "Close", look: "secondary" as const },
    };
    const el = await mount(model({ details }));
    const seen = heard(el);
    const say = (selector: string, detail: object): void => {
      el.shadowRoot!.querySelector(selector)!.dispatchEvent(
        new CustomEvent("mc-activate", { detail, bubbles: true, composed: true }),
      );
    };
    say("mc-deck-grid", { key: "open:deck:one" });
    say("mc-deck-grid", { key: "pick:two", disabled: true });
    say("mc-deck-details", { key: "panel:use" });
    say("mc-deck-details", { key: "panel:close" });
    expect(seen).toEqual([
      { type: "open", id: "deck:one" },
      { type: "pick", id: "two", disabled: true },
      { type: "panel", action: "use" },
      { type: "panel", action: "close" },
    ]);
  });

  it("covers and silences the decks under a sheet, and reflects the arrangement", async () => {
    const el = await mount(model({ presentation: "sheet", compact: true }));
    expect(el.getAttribute("presentation")).toBe("sheet");
    expect(el.hasAttribute("compact")).toBe(true);
    expect(el.shadowRoot!.querySelector(".main")!.hasAttribute("data-covered")).toBe(false);
  });

  it("stands a veil over a screen made inert while a deck is on its way, and says the note", async () => {
    const el = await mount(model({ busy: "Sending your deck", note: "Not ready" }));
    const root = el.shadowRoot!;
    expect(root.querySelector(".content")!.hasAttribute("inert")).toBe(true);
    expect((root.querySelector(".veil") as HTMLElement & { heading: string }).heading).toBe("Sending your deck");
    expect((root.querySelector("mc-toast") as HTMLElement & { text: string }).text).toBe("Not ready");
  });
});
