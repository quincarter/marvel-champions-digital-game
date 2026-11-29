// @vitest-environment happy-dom
import "@mc/ui";
import { afterEach, describe, expect, it, vi } from "vitest";
import { isBarOwnPress } from "./top-bar-press.js";

afterEach(() => document.body.replaceChildren());

describe("isBarOwnPress", () => {
  it("is true for the bar's own press and false for a control slotted into it", async () => {
    const bar = document.createElement("mc-top-bar");
    const slotted = document.createElement("button");
    slotted.slot = "end";
    bar.append(slotted);
    document.body.append(bar);
    await bar.updateComplete;
    const seen: boolean[] = [];
    bar.addEventListener("mc-press", (event) => seen.push(isBarOwnPress(event)));
    slotted.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    bar
      .shadowRoot!.querySelector("div, button, span")!
      .dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    bar.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    expect(seen).toEqual([false, true, true]);
  });

  it("refuses a listener that is not on a node", () => {
    const event = new Event("mc-press");
    expect(isBarOwnPress(event)).toBe(false);
    expect(vi.isMockFunction(isBarOwnPress)).toBe(false);
  });
});
