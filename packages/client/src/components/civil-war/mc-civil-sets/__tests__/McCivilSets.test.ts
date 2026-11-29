// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import "../mc-civil-sets.js";
import { useEnglish, useSpanish } from "../../../../i18n/test-language.js";
import type { McCivilSets } from "../McCivilSets.js";

afterEach(() => {
  document.body.replaceChildren();
  useEnglish();
});

async function mount(over: Record<string, unknown> = {}): Promise<McCivilSets> {
  const el = document.createElement("mc-civil-sets");
  el.modular = {
    counterLine: "2 of 4 chosen",
    hint: null,
    chosen: 2,
    rangeLabel: "",
    hidden: false,
    sections: [
      {
        key: "side",
        label: "This side",
        tiles: [
          {
            id: "bomb",
            name: "Bomb Scare",
            cardCount: 6,
            descriptor: "Treachery",
            action: "civil:set:bomb",
            selected: true,
            recommended: true,
            enabled: true,
            faces: [],
          },
        ],
      },
    ],
    ...over,
  } as never;
  el.pictures = { leader: () => ({ src: null }), face: () => ({ src: null }), back: { src: null } };
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const tileOf = (el: McCivilSets) => el.shadowRoot!.querySelector("mc-set-tile")!;

describe("mc-civil-sets", () => {
  it("renders what it is given", async () => {
    const el = await mount();
    const root = el.shadowRoot!;
    expect(root.querySelector(".counter")!.textContent).toBe("2 of 4 chosen");
    expect(tileOf(el).getAttribute("stop-prefix")).toBe("civil:set:");
    expect(tileOf(el).tile!.label).toBe("Recommended · 6 cards · Treachery");
  });

  it("says act for the tile's builder action when the shared tile is toggled, and sheet for its cards", async () => {
    const el = await mount();
    const heard = vi.fn();
    el.addEventListener("mc-civil-war", (event) => heard((event as CustomEvent).detail));
    const escaped = vi.fn();
    el.addEventListener("mc-set-tile", escaped);
    const detail = (type: string) => ({ detail: { type, id: "bomb" }, bubbles: true, composed: true });
    tileOf(el).dispatchEvent(new CustomEvent("mc-set-tile", detail("toggle")));
    tileOf(el).dispatchEvent(new CustomEvent("mc-set-tile", detail("cards")));
    expect(heard.mock.calls.map((c) => c[0])).toEqual([
      { type: "act", action: "civil:set:bomb" },
      { type: "sheet", id: "bomb" },
    ]);
    // The tile's event is this screen's to read: it never reaches Set up the table's listeners above.
    expect(escaped).not.toHaveBeenCalled();
  });

  it("does not consume Set up the table's mc-setup event", async () => {
    const el = await mount();
    const heard = vi.fn();
    el.addEventListener("mc-civil-war", heard);
    tileOf(el).dispatchEvent(
      new CustomEvent("mc-setup", { detail: { type: "modular-toggle", id: "bomb" }, bubbles: true, composed: true }),
    );
    expect(heard).not.toHaveBeenCalled();
  });

  it("writes the tile line and the hidden counter in Spanish, with the plural count", async () => {
    useSpanish();
    const el = await mount();
    expect(tileOf(el).tile!.label).toBe("Recomendado · 6 cartas · Treachery");
    const hidden = await mount({ hidden: true });
    expect(hidden.shadowRoot!.querySelector(".counter")!.textContent).toBe("2 conjuntos modulares elegidos, ocultos.");
  });
});
