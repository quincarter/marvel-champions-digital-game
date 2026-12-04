// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { builderEvents, inner, mount, press, stopKeys, stop } from "../../shared/test-support.js";
import "../mc-printing-picker.js";
import type { McPrintingPicker } from "../McPrintingPicker.js";
import type { PrintingPickerModel } from "../mc-printing-picker.types.js";

afterEach(() => document.body.replaceChildren());

const option = (id: string | null, selected: boolean) => ({
  id,
  name: id === null ? "Main printing" : "Guardian",
  stats: "THW 2 · ATK 2 · DEF 1 · HP 10 · hand 5",
  traits: "",
  cardId: "x.ff.01a",
  picture: { src: null },
  selected,
  selectedLabel: "chosen",
});

const model = (over: Partial<PrintingPickerModel> = {}): PrintingPickerModel => ({
  label: "identity printing",
  options: [option(null, true), option("x.ff.01g", false)],
  disabled: null,
  ...over,
});

describe("mc-printing-picker", () => {
  it("draws one option per printing, the main one first, each a focus stop", async () => {
    const el = await mount<McPrintingPicker>("mc-printing-picker", { model: model() });
    expect(stopKeys(el)).toEqual(["printing:main", "printing:x.ff.01g"]);
    expect(inner(el, ".label")!.textContent).toBe("identity printing");
  });

  it("raises the builder's printing event with the printing's code (null for the main one)", async () => {
    const el = await mount<McPrintingPicker>("mc-printing-picker", { model: model() });
    const events = builderEvents(el);
    press(stop(el, "printing:x.ff.01g"));
    press(stop(el, "printing:main"));
    expect(events).toEqual([
      { type: "printing", id: "x.ff.01g" },
      { type: "printing", id: null },
    ]);
  });

  it("locks every option and says why when the deck is frozen", async () => {
    const el = await mount<McPrintingPicker>("mc-printing-picker", { model: model({ disabled: "Frozen." }) });
    const seen: unknown[] = [];
    el.addEventListener("mc-deck-builder", (e) => seen.push(e));
    press(stop(el, "printing:x.ff.01g"));
    expect(seen).toEqual([]);
    expect(inner(el, ".note")!.textContent).toBe("Frozen.");
  });

  it("draws nothing without a model", async () => {
    const el = await mount<McPrintingPicker>("mc-printing-picker", { model: null });
    expect(el.shadowRoot!.children.length).toBe(0);
  });
});
