// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { cell } from "../../test-support.js";
import "../mc-market-cell.js";

afterEach(() => document.body.replaceChildren());

describe("mc-market-cell", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-market-cell", { model: cell });
    const words = wordsOf(el);
    expect(words).toContain("1U");
    expect(words).toContain("EVENT · THWART");
    expect(words).toContain("SNEAKY PLAN");
    expect(words).toContain("Hero Action (thwart): remove 2 threat.");
    const seen: unknown[] = [];
    el.addEventListener("mc-pressed", (event) => seen.push((event as CustomEvent<{ action: unknown }>).detail.action));
    (el as unknown as { press(): void; inspect(): void }).press();
    (el as unknown as { press(): void; inspect(): void }).inspect();
    expect(seen).toEqual([
      { type: "toggle", cardId: "16150", price: 1 },
      { type: "inspect", cardId: "16150", note: "" },
    ]);
  });
});
