// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import "../mc-civil-sheet.js";
import { civilSheetCopyOf } from "../../../../view/civil-sheet-copy.js";
import type { SetSheetView } from "../../../../view/civil-war-builder-art.js";
import type { McCivilSheet } from "../McCivilSheet.js";

afterEach(() => document.body.replaceChildren());

const SHEET = {
  setId: "bomb",
  name: "Bomb Scare",
  totalCards: 6,
  cards: [
    {
      copies: 2,
      type: "treachery",
      typeWord: "Treachery",
      face: { cardId: "c", face: { kind: "front" }, landscape: false, name: "Bomb" },
    },
  ],
} as unknown as SetSheetView;

async function mount(lang: "en" | "es" = "en", picked = false): Promise<McCivilSheet> {
  const el = document.createElement("mc-civil-sheet");
  el.sheet = SHEET;
  el.copy = civilSheetCopyOf(SHEET, picked, lang);
  el.setId = "bomb";
  el.enabled = true;
  el.pictures = { leader: () => ({ src: null }), face: () => ({ src: null }), back: { src: null } };
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-civil-sheet", () => {
  it("says the set sheet's words in English, with the count and type words from its copy", async () => {
    const el = await mount();
    const root = el.shadowRoot!;
    expect(root.querySelector(".intro")!.textContent!.trim()).toBe("6 cards, 1 different. Tap a card to read it.");
    expect(root.querySelector("[data-stop='civil:sheet:action']")).toHaveProperty("label", "Add this set");
    expect(root.querySelector("[data-stop='civil:sheet:close']")).toHaveProperty("label", "Close");
  });

  it("says Remove this set for a chosen set", async () => {
    const el = await mount("en", true);
    expect(el.shadowRoot!.querySelector("[data-stop='civil:sheet:action']")).toHaveProperty("label", "Remove this set");
  });

  it("says all of it in Spanish: the intro and count, the type words and both buttons", async () => {
    const el = await mount("es");
    const root = el.shadowRoot!;
    expect(root.querySelector(".intro")!.textContent!.trim()).toBe("6 cartas, 1 distinta. Toca una carta para leerla.");
    expect(root.querySelector(".type")!.textContent).toBe("x2 · Traición");
    expect(root.querySelector("[data-stop='civil:sheet:action']")).toHaveProperty("label", "Añadir este conjunto");
    expect(root.querySelector("[data-stop='civil:sheet:close']")).toHaveProperty("label", "Cerrar");
    const chosen = await mount("es", true);
    expect(chosen.shadowRoot!.querySelector("[data-stop='civil:sheet:action']")).toHaveProperty(
      "label",
      "Quitar este conjunto",
    );
  });

  it("renders what it is given", async () => {
    const el = await mount();
    const root = el.shadowRoot!;
    expect(
      root.querySelector("mc-dialog")!.getAttribute("heading") ??
        (root.querySelector("mc-dialog") as unknown as { heading: string }).heading,
    ).toBe("Bomb Scare");
    expect(root.querySelector(".type")!.textContent).toBe("x2 · Treachery");
    expect(root.querySelector("[data-stop='civil:sheet:action']")!.getAttribute("label") ?? "").toBeDefined();
  });

  it("adds the set from the footer button and closes from Close", async () => {
    const el = await mount();
    const heard = vi.fn();
    el.addEventListener("mc-civil-war", (event) => heard((event as CustomEvent).detail));
    for (const stop of ["civil:sheet:action", "civil:sheet:close"])
      el.shadowRoot!.querySelector(`[data-stop='${stop}']`)!.dispatchEvent(
        new CustomEvent("mc-press", { bubbles: true, composed: true }),
      );
    expect(heard.mock.calls).toEqual([[{ type: "act", action: "civil:set:bomb" }], [{ type: "sheet", id: null }]]);
  });

  it("closes on its own dialog's dismissal but not on one from a dialog nested in it", async () => {
    const el = await mount();
    const heard = vi.fn();
    el.addEventListener("mc-civil-war", (event) => heard((event as CustomEvent).detail));
    const dialog = el.shadowRoot!.querySelector("mc-dialog")!;
    const nested = document.createElement("mc-dialog");
    dialog.append(nested);
    nested.dispatchEvent(new CustomEvent("mc-dialog-dismiss", { bubbles: true, composed: true }));
    expect(heard).not.toHaveBeenCalled();
    dialog.dispatchEvent(new CustomEvent("mc-dialog-dismiss", { bubbles: true, composed: true }));
    expect(heard).toHaveBeenCalledWith({ type: "sheet", id: null });
  });
});
