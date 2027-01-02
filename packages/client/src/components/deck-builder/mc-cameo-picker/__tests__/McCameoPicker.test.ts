// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { builderEvents, inner, mount, press, settle, stop, stopKeys } from "../../shared/test-support.js";
import "../mc-cameo-picker.js";
import type { McCameoPicker } from "../McCameoPicker.js";
import type { CameoPickerModel } from "../mc-cameo-picker.types.js";

afterEach(() => document.body.replaceChildren());

const option = (id: string, name: string) => ({
  id,
  name,
  hero: "Spider-Man",
  picture: { src: null },
  need: null,
  selected: false,
  selectedLabel: "chosen",
});

const model = (over: Partial<CameoPickerModel> = {}): CameoPickerModel => ({
  title: "Cameo's ally",
  search: { text: "", placeholder: "Search allies or heroes", clearLabel: "Clear" },
  options: [option("01002", "Black Cat"), option("01011", "Hawkeye")],
  emptyText: "No ally matches.",
  closeLabel: "Close",
  ...over,
});

describe("mc-cameo-picker", () => {
  it("draws the search, one stop per ally and Close, and says what was pressed", async () => {
    const el = await mount<McCameoPicker>("mc-cameo-picker", { model: model() });
    expect(stopKeys(el).filter((key) => key.startsWith("cameo:"))).toEqual(["cameo:01002", "cameo:01011"]);
    expect(el.field).not.toBeNull();
    const events = builderEvents(el);
    press(stop(el, "cameo:01011"));
    press(stop(el, "cameo-close"));
    expect(events).toEqual([{ type: "cameo-pick", cardId: "01011" }, { type: "sheet-close" }]);
  });

  it("raises the search's text", async () => {
    const el = await mount<McCameoPicker>("mc-cameo-picker", { model: model() });
    const events = builderEvents(el);
    inner(el, "mc-search-bar")!.dispatchEvent(
      new CustomEvent("mc-search", { detail: { value: "cat" }, bubbles: true, composed: true }),
    );
    expect(events).toEqual([{ type: "cameo-search", text: "cat" }]);
  });

  it("marks an ally the deck cannot fully use, and still offers it", async () => {
    const marked = { ...option("43003", "Honey Badger"), need: "Not in this deck: X-23" };
    const el = await mount<McCameoPicker>("mc-cameo-picker", { model: model({ options: [marked] }) });
    const ally = inner(el, "mc-cameo-option")!;
    expect(ally.shadowRoot!.querySelector(".need")!.textContent).toBe("Not in this deck: X-23");
    const events = builderEvents(el);
    press(stop(el, "cameo:43003"));
    expect(events).toEqual([{ type: "cameo-pick", cardId: "43003" }]);
  });

  it("says when nothing matches", async () => {
    const el = await mount<McCameoPicker>("mc-cameo-picker", { model: model({ options: [] }) });
    await settle(el);
    expect(inner(el, ".empty")!.textContent).toBe("No ally matches.");
    expect(inner(el, ".grid")).toBeNull();
  });
});
