// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-inspect-chips";
import { McInspectChipsStyles } from "../mc-inspect-chips.styles.js";

afterEach(() => document.body.replaceChildren());

describe("mc-inspect-chips", () => {
  it("draws a pressable chip for an action and plain words for a trait", async () => {
    const el = document.createElement("mc-inspect-chips");
    el.row = {
      heading: "keywords on this card",
      chips: [
        { text: "Retaliate 1", action: { type: "keyword", id: "retaliate" } },
        { text: "Avenger", action: null },
      ],
    };
    document.body.append(el);
    await el.updateComplete;
    const root = el.shadowRoot!;
    expect(root.querySelector(".heading")!.textContent).toBe("keywords on this card");
    const chip = root.querySelector("mc-chip")!;
    expect(chip.getAttribute("data-stop")).toBe("chip:keyword:retaliate");
    expect(chip.action).toEqual({ type: "keyword", id: "retaliate" });
    expect(root.querySelector(".plain")!.textContent).toBe("Avenger");
  });

  it("marks a card chip named by card id as a hover picture", async () => {
    const el = document.createElement("mc-inspect-chips");
    el.row = {
      heading: "Brings into play",
      chips: [{ text: "Double-Cross", action: { type: "cardId", id: "63035" } }],
    };
    document.body.append(el);
    await el.updateComplete;
    const chip = el.shadowRoot!.querySelector("mc-chip")!;
    expect(chip.getAttribute("data-card")).toBe("63035");
    expect(chip.getAttribute("data-stop")).toBe("chip:cardId:63035");
    expect(chip.action).toEqual({ type: "cardId", id: "63035" });
  });

  it("gives a card's two sides their own chips, stops and keys, the back side marked for hover (#1679)", async () => {
    const el = document.createElement("mc-inspect-chips");
    el.row = {
      heading: "Cards named here",
      chips: [
        { text: "Dense", action: { type: "cardId", id: "26002" } },
        { text: "Intangible", action: { type: "cardId", id: "26002", face: "flipSide" } },
      ],
    };
    document.body.append(el);
    await el.updateComplete;
    const chips = [...el.shadowRoot!.querySelectorAll("mc-chip")];
    expect(chips.map((chip) => chip.getAttribute("data-stop"))).toEqual([
      "chip:cardId:26002",
      "chip:cardId:26002:flipSide",
    ]);
    expect(chips.map((chip) => chip.getAttribute("data-face"))).toEqual([null, "flipSide"]);
  });

  it("presses on the focus route's click, so the keyboard and a controller open a chip", async () => {
    const el = document.createElement("mc-inspect-chips");
    el.row = {
      heading: "Cards named here",
      chips: [{ text: "Safehouse", action: { type: "cardId", id: "40197" } }],
    };
    document.body.append(el);
    await el.updateComplete;
    const chip = el.shadowRoot!.querySelector("mc-chip")!;
    await chip.updateComplete;
    const pressed: unknown[] = [];
    el.addEventListener("mc-pressed", (event) => pressed.push((event as CustomEvent).detail));
    chip.click();
    expect(pressed).toHaveLength(1);
  });

  it("draws nothing for an empty row", async () => {
    const el = document.createElement("mc-inspect-chips");
    el.row = { heading: "traits", chips: [] };
    document.body.append(el);
    await el.updateComplete;
    expect(el.shadowRoot!.children.length).toBe(0);
  });

  it("hands its own colour to each chip, not mc-chip's ink host colour (unreadable on the dark Rules panel, #1135)", () => {
    expect(McInspectChipsStyles.cssText).toMatch(/\.chip\s*\{[^}]*[\s;]color:\s*inherit;/);
  });
});
