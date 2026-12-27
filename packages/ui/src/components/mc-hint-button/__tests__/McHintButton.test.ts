import { afterEach, describe, expect, it } from "vitest";
import "../mc-hint-button.js";
import type { McHintButton } from "../McHintButton.js";

afterEach(() => document.body.replaceChildren());

async function button(props: Partial<McHintButton> = {}): Promise<McHintButton> {
  const el = document.createElement("mc-hint-button");
  Object.assign(el, props);
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const glyph = {
  specs: [{ kind: "key" as const, label: "Esc" }],
  height: 16,
  ground: "ink" as const,
  expanded: true,
  still: true,
};

describe("mc-hint-button", () => {
  it("is the plain button without a glyph", async () => {
    const el = await button({ label: "Back" });
    expect(el.shadowRoot!.querySelector("mc-glyph")).toBeNull();
    expect(el.shadowRoot!.querySelector("mc-button")!.label).toBe("Back");
  });

  it("a steady one keeps the glyph's room when the glyph folds or goes, and takes none before one has shown", async () => {
    const el = await button({ label: "Close", steady: true });
    const room = () => parseFloat(el.style.getPropertyValue("--mc-label-inset"));
    expect(room()).toBe(0);
    el.glyph = glyph;
    await el.updateComplete;
    const held = room();
    expect(held).toBeGreaterThan(0);
    // A moving mouse folds the glyph, and resting opens it again.
    el.glyph = { ...glyph, expanded: false };
    await el.updateComplete;
    expect(room()).toBe(held);
    el.glyph = null;
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector("mc-glyph")).toBeNull();
    expect(room()).toBe(held);
    // The hints switched off altogether: the room goes, and does not come back by itself.
    el.steady = false;
    await el.updateComplete;
    expect(room()).toBe(0);
    el.steady = true;
    await el.updateComplete;
    expect(room()).toBe(0);
  });

  it("draws the glyph beside the word and keeps the word clear of it", async () => {
    const el = await button({ label: "Back", glyph });
    expect(el.shadowRoot!.querySelector("mc-glyph")).not.toBeNull();
    expect(parseFloat(el.style.getPropertyValue("--mc-label-inset"))).toBeGreaterThan(0);
  });

  it("raises mc-press from a focus stop click (detail 0) but not from a pointer click, and not while disabled", async () => {
    const el = await button({ label: "Go" });
    let presses = 0;
    el.addEventListener("mc-press", () => presses++);
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
    expect(presses).toBe(0);
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 }));
    expect(presses).toBe(1);
    el.disabled = true;
    await el.updateComplete;
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 }));
    expect(presses).toBe(1);
  });
});

describe("mc-hint-button tap height", () => {
  it("keeps a 44px floor on the host and its button, hugging or not (a bar's end slot sizes it from its content)", async () => {
    const { McHintButtonStyles } = await import("../mc-hint-button.styles.js");
    const css = McHintButtonStyles.cssText;
    expect(css.match(/min-block-size:\s*var\(--mc-button-min-height,\s*44px\)/g)).toHaveLength(2);
  });

  it("hands wrap on to its mc-button, so a long word takes a second line", async () => {
    const el = await button({ label: "A long word" });
    el.wrap = true;
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector("mc-button")!.hasAttribute("wrap")).toBe(true);
  });

  it("focus() reaches the inner button of its mc-button", async () => {
    const el = await button({ label: "Play" });
    el.focus();
    const inner = el.shadowRoot!.querySelector("mc-button")!;
    expect(inner.shadowRoot!.activeElement).toBe(inner.shadowRoot!.querySelector("button"));
  });
});
