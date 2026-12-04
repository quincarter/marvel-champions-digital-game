// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import type { PressDetail } from "@mc/ui";
import { inner, mount, press, tap } from "../../shared/test-support.js";
import "../mc-printing-option.js";
import type { McPrintingOption } from "../McPrintingOption.js";
import type { PrintingOptionModel } from "../mc-printing-option.types.js";

afterEach(() => document.body.replaceChildren());

const model = (over: Partial<PrintingOptionModel> = {}): PrintingOptionModel => ({
  id: "x.ff.01g",
  name: "Guardian",
  stats: "THW 2 · ATK 3 · DEF 2 · HP 12 · hand 5",
  traits: "Avenger, Guardian",
  cardId: "x.ff.01a",
  picture: { src: "g.png" },
  selected: false,
  selectedLabel: "chosen",
  ...over,
});

const heard = (el: HTMLElement): PressDetail[] => {
  const seen: PressDetail[] = [];
  el.addEventListener("mc-pressed", (e) => seen.push((e as CustomEvent<PressDetail>).detail));
  return seen;
};

describe("mc-printing-option", () => {
  it("is the printing:<id> stop with its name, stats and traits, and the picture opens the card hover", async () => {
    const el = await mount<McPrintingOption>("mc-printing-option", { model: model() });
    expect(el.dataset.stop).toBe("printing:x.ff.01g");
    expect(inner(el, ".name")!.textContent).toBe("Guardian");
    expect(inner(el, ".stats")!.textContent).toContain("HP 12");
    expect(inner(el, ".traits")!.textContent).toBe("Avenger, Guardian");
    expect(inner(el, "mc-card-art")!.getAttribute("card-id")).toBe("x.ff.01a");
  });

  it("is printing:main for the main printing, and says its state as a radio, with a tick when chosen", async () => {
    const el = await mount<McPrintingOption>("mc-printing-option", { model: model({ id: null, selected: true }) });
    expect(el.dataset.stop).toBe("printing:main");
    expect(el.getAttribute("role")).toBe("radio");
    expect(el.getAttribute("aria-checked")).toBe("true");
    expect(inner(el, ".tick")!.getAttribute("aria-label")).toBe("chosen");
  });

  it("chooses on a tap (press and release) and on the route's Enter", async () => {
    const el = await mount<McPrintingOption>("mc-printing-option", { model: model() });
    const seen = heard(el);
    tap(el);
    press(el);
    expect(seen).toEqual([
      { action: { type: "printing", id: "x.ff.01g" }, hold: false },
      { action: { type: "printing", id: "x.ff.01g" }, hold: false },
    ]);
  });

  it("says null for the main printing, and does nothing while disabled", async () => {
    const el = await mount<McPrintingOption>("mc-printing-option", { model: model({ id: null }) });
    const seen = heard(el);
    press(el);
    el.disabled = true;
    await el.updateComplete;
    press(el);
    expect(seen).toEqual([{ action: { type: "printing", id: null }, hold: false }]);
  });
});
