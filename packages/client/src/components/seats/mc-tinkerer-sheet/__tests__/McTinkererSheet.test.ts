// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-tinkerer-sheet.js";
import type { McTinkererSheet } from "../McTinkererSheet.js";
import type { SeatsEvent, TinkererSheetModel } from "../../seats.types.js";

afterEach(() => document.body.replaceChildren());

const sheet = (over: Partial<TinkererSheetModel> = {}): TinkererSheetModel => ({
  title: "Tinkerer",
  message: "The randomizer picked Storm in Protection, but you don't have a deck for that yet.",
  stamps: [{ label: "Protection", fill: "#40a040", ink: "#111111" }],
  createLabel: "Create deck",
  importLabel: "Import deck",
  rerollLabel: "Reroll",
  backLabel: "Back",
  ...over,
});

async function mount(model: TinkererSheetModel | null): Promise<{ el: McTinkererSheet; seen: SeatsEvent[] }> {
  const el = document.createElement("mc-tinkerer-sheet") as McTinkererSheet;
  el.model = model;
  const seen: SeatsEvent[] = [];
  el.addEventListener("mc-seats", (event) => seen.push((event as CustomEvent<SeatsEvent>).detail));
  document.body.append(el);
  await el.updateComplete;
  return { el, seen };
}

const stop = (el: McTinkererSheet, key: string): HTMLElement =>
  el.shadowRoot!.querySelector<HTMLElement>(`[data-stop="${key}"]`)!;

describe("mc-tinkerer-sheet", () => {
  it("draws nothing without a model", async () => {
    const { el } = await mount(null);
    expect(el.shadowRoot!.querySelector(".box")).toBeNull();
  });

  it("says what was rolled, with the aspect stamps, and offers the three ways on and Back", async () => {
    const { el } = await mount(sheet());
    expect(el.shadowRoot!.querySelector(".message")!.textContent).toContain("Storm in Protection");
    expect(el.shadowRoot!.querySelector(".box")!.getAttribute("aria-label")).toBe("Tinkerer");
    expect(el.shadowRoot!.querySelector("mc-aspect-stamps")!.stamps).toHaveLength(1);
    const keys = [...el.shadowRoot!.querySelectorAll<HTMLElement>("[data-stop]")].map((one) => one.dataset.stop);
    expect(keys).toEqual(["tinkerer-create", "tinkerer-import", "tinkerer-reroll", "tinkerer-close"]);
    expect(stop(el, "tinkerer-reroll").getAttribute("label")).toBe("Reroll");
  });

  it("raises each choice once for its button", async () => {
    const { el, seen } = await mount(sheet());
    stop(el, "tinkerer-create").click();
    stop(el, "tinkerer-import").click();
    stop(el, "tinkerer-reroll").click();
    expect(seen).toEqual([
      { type: "tinkerer", choice: "create" },
      { type: "tinkerer", choice: "import" },
      { type: "tinkerer", choice: "reroll" },
    ]);
  });

  it("closes from Back, from the scrim and from Escape, and not from a press inside the box", async () => {
    const { el, seen } = await mount(sheet());
    stop(el, "tinkerer-close").click();
    el.shadowRoot!.querySelector<HTMLElement>(".scrim")!.click();
    el.shadowRoot!.querySelector<HTMLElement>(".box")!.click();
    el.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true }));
    expect(seen).toEqual([
      { type: "tinkerer", choice: "close" },
      { type: "tinkerer", choice: "close" },
      { type: "tinkerer", choice: "close" },
    ]);
  });
});
