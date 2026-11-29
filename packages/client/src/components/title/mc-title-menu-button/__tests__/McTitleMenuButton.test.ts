// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-title-menu-button.js";
import type { TitleMenuRow } from "../mc-title-menu-button.types.js";

afterEach(() => document.body.replaceChildren());

async function row(over: Partial<TitleMenuRow> = {}) {
  const el = document.createElement("mc-title-menu-button");
  el.row = { key: "decks", label: "Mazos y colección", kind: "secondary", width: "full", ...over };
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-title-menu-button", () => {
  it("draws a button that is the focus stop for its key, with its words", async () => {
    const el = await row();
    const button = el.shadowRoot!.querySelector("mc-button")!;
    expect(button.getAttribute("data-stop")).toBe("decks");
    expect(button.label).toBe("Mazos y colección");
    expect(el.getAttribute("kind")).toBe("secondary");
  });

  it("wears a badge, a tag and a platform mark with its tooltip as pictures over the button", async () => {
    const el = await row({
      badge: "3",
      tag: "BETA",
      tall: true,
      icon: {
        grid: 24,
        ops: [{ k: "circle", cx: 12, cy: 12, r: 8, stroke: "currentColor", sw: 2 }],
        label: "Jugado en Windows",
      },
    });
    const root = el.shadowRoot!;
    expect(root.querySelector(".badge")!.textContent).toBe("3");
    expect(root.querySelector(".tag")!.textContent).toBe("BETA");
    expect(root.querySelector(".icon")!.getAttribute("aria-label")).toBe("Jugado en Windows");
    expect(root.querySelector(".tip")!.textContent).toBe("Jugado en Windows");
    expect(el.hasAttribute("tall")).toBe(true);
  });

  it("dims and reflects a disabled row, and hangs the glyph only when given one", async () => {
    const el = await row({ disabled: true, glyph: { specs: [], height: 16, ground: "ink", openness: 1 } });
    expect(el.hasAttribute("disabled")).toBe(true);
    expect(el.shadowRoot!.querySelector("mc-button")!.hasAttribute("disabled")).toBe(true);
    expect(el.shadowRoot!.querySelector("mc-glyph-hint")).not.toBeNull();
  });

  it("raises mc-press when the button is clicked as the route does", async () => {
    const el = await row();
    let pressed = 0;
    el.addEventListener("mc-press", () => pressed++);
    el.shadowRoot!.querySelector<HTMLElement>("mc-button")!.click();
    expect(pressed).toBe(1);
  });

  it("draws the mark through the shared renderer, keeping a dash, opacity and corner radius", async () => {
    const el = await row({
      icon: {
        grid: 24,
        ops: [{ k: "rect", x: 1, y: 1, w: 10, h: 10, rx: 3, stroke: "#fff", dash: [2, 1], alpha: 0.5 }],
        label: "Mark",
      },
    });
    const rect = el.shadowRoot!.querySelector("svg rect")!;
    expect(rect.getAttribute("rx")).toBe("3");
    expect(rect.getAttribute("stroke-dasharray")).toBe("2 1");
    expect(rect.getAttribute("opacity")).toBe("0.5");
  });
});
