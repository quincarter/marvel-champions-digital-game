// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { option } from "../../test-support.js";
import "../mc-aftermath-option.js";
import { McAftermathOptionStyles } from "../mc-aftermath-option.styles.js";

afterEach(() => document.body.replaceChildren());

describe("mc-aftermath-option", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-aftermath-option", { model: option });
    const words = wordsOf(el);
    expect(words).toContain("SHIELD GEAR");
    expect(words).toContain("Cost 1 · Attach to a hero.");
    const seen: unknown[] = [];
    el.addEventListener("mc-pressed", (event) => seen.push((event as CustomEvent<{ action: unknown }>).detail.action));
    (el as unknown as { press(): void; inspect(): void }).press();
    (el as unknown as { press(): void; inspect(): void }).inspect();
    expect(seen).toEqual([
      { type: "pick", seat: 1, cardId: "27040" },
      { type: "inspect", cardId: "27040" },
    ]);
  });

  it("keeps its words out of the pointer's way: a real pointer on them did not press (found in a browser, not by a synthetic one)", () => {
    expect(McAftermathOptionStyles.cssText).toMatch(/\.text[^{]*\{\s*pointer-events:\s*none/);
  });
});
