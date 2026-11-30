// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import "../mc-aftermath-decline.js";

afterEach(() => document.body.replaceChildren());

describe("mc-aftermath-decline", () => {
  it("says its words, says it is chosen, and declines for its seat on a press", async () => {
    const el = await mount<HTMLElement & { press(): void }>("mc-aftermath-decline", {
      label: "Keep none",
      seat: 2,
      chosen: true,
    });
    expect(wordsOf(el)).toContain("Keep none");
    expect(el.getAttribute("aria-pressed")).toBe("true");
    const seen: unknown[] = [];
    el.addEventListener("mc-pressed", (event) => seen.push((event as CustomEvent<{ action: unknown }>).detail.action));
    el.press();
    expect(seen).toEqual([{ type: "decline", seat: 2 }]);
  });

  it("takes no press once the column is confirmed", async () => {
    const el = await mount<HTMLElement & { press(): void }>("mc-aftermath-decline", {
      label: "Keep none",
      seat: 2,
      disabled: true,
    });
    const seen: unknown[] = [];
    el.addEventListener("mc-pressed", () => seen.push(1));
    el.press();
    expect(seen).toEqual([]);
  });
});
