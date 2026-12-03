// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-set-tile";
import type { SetTileEventDetail } from "../mc-set-tile.types";
import type { SetTileInput } from "../mc-set-tile.types";

afterEach(() => document.body.replaceChildren());

/** Presses a control a query found by its attribute (typed as a plain `Element`). */
const press = (el: Element | null | undefined): void => (el as unknown as { press(): void }).press();

const tile = (over: Partial<SetTileInput> = {}): SetTileInput => ({
  id: "bomb_scare",
  name: "Bomb Scare",
  label: "CHOSEN · 6 CARDS",
  selected: true,
  barred: false,
  dim: false,
  picture: { source: { src: "bomb.jpg" }, cardId: "01100" },
  ...over,
});

async function make(input: SetTileInput | null, mode: "wide" | "phone" = "wide") {
  const el = document.createElement("mc-set-tile");
  el.tile = input;
  el.mode = mode;
  document.body.append(el);
  await el.updateComplete;
  const seen: SetTileEventDetail[] = [];
  el.addEventListener("mc-set-tile", (e) => seen.push(e.detail));
  return { el, seen };
}

describe("mc-set-tile", () => {
  it("marks an extra set: a tag and stripe wide, EXTRA leading the meta line on a phone (#1135)", async () => {
    const wide = await make(tile({ extra: true }));
    expect(wide.el.shadowRoot!.querySelector(".extra-tag")?.textContent).toBe("EXTRA");
    expect(wide.el.shadowRoot!.querySelector(".extra-stripe")).not.toBeNull();
    document.body.replaceChildren();
    const phone = await make(tile({ extra: true }), "phone");
    expect(phone.el.shadowRoot!.querySelector(".extra-stripe")).not.toBeNull();
    expect(phone.el.shadowRoot!.querySelector("mc-check-row")?.getAttribute("meta")).toBe("EXTRA · CHOSEN · 6 CARDS");
    document.body.replaceChildren();
    const plain = await make(tile());
    expect(plain.el.shadowRoot!.querySelector(".extra-tag, .extra-stripe")).toBeNull();
  });

  it("draws a card with its name and count line, red-bordered when chosen, that toggles the set", async () => {
    const { el, seen } = await make(tile());
    const card = el.shadowRoot!.querySelector("mc-press-card")!;
    expect(card.getAttribute("data-stop")).toBe("modular:bomb_scare");
    expect(card.hasAttribute("selected")).toBe(true);
    expect(card.textContent).toContain("Bomb Scare");
    expect(card.textContent).toContain("CHOSEN · 6 CARDS");
    card.press();
    expect(seen).toEqual([{ type: "toggle", id: "bomb_scare" }]);
  });

  it("opens the set's cards from the picture's area, the Cards tab and a hold, none of which toggle", async () => {
    const { el, seen } = await make(tile());
    el.shadowRoot!.querySelector("mc-hit-area")!.press();
    press(el.shadowRoot!.querySelector("mc-chip.tab")!);
    el.shadowRoot!.querySelector("mc-press-card")!.inspect();
    expect(seen).toEqual([
      { type: "cards", id: "bomb_scare" },
      { type: "cards", id: "bomb_scare" },
      { type: "cards", id: "bomb_scare" },
    ]);
  });

  it("does nothing on a tap of a barred set, which is faded", async () => {
    const { el, seen } = await make(tile({ barred: true, dim: true, selected: false }));
    el.shadowRoot!.querySelector("mc-press-card")!.press();
    expect(seen).toEqual([]);
    expect(el.shadowRoot!.querySelector("mc-press-card")!.hasAttribute("dim")).toBe(true);
  });

  it("raises the card hover from the picture's area for a mouse, and not for a finger", async () => {
    const { el } = await make(tile());
    const hovered: string[] = [];
    el.addEventListener("mc-card-hover", (e) => hovered.push(e.detail.cardId));
    const area = el.shadowRoot!.querySelector("mc-hit-area")!;
    area.dispatchEvent(new PointerEvent("pointerenter", { pointerType: "touch" }));
    area.dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }));
    expect(hovered).toEqual(["01100"]);
  });

  it("is a check row with the picture at its end on a phone, and has no picture area for a set without one", async () => {
    const { el } = await make(tile(), "phone");
    const row = el.shadowRoot!.querySelector("mc-check-row")!;
    expect(row.hasAttribute("checked")).toBe(true);
    expect(el.shadowRoot!.querySelector("mc-press-card")).toBeNull();
    const bare = await make(tile({ picture: null }));
    expect(bare.el.shadowRoot!.querySelector("mc-hit-area")).toBeNull();
    expect(bare.el.shadowRoot!.querySelector("mc-picture-tile")).toBeNull();
  });
});
