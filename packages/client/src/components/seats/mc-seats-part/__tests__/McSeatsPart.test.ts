// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import "../mc-seats-part.js";
import type { McSeatsPart } from "../McSeatsPart.js";

function part(action: unknown): { el: McSeatsPart; button: HTMLButtonElement; seen: unknown[] } {
  const el = document.createElement("mc-seats-part") as McSeatsPart;
  el.action = action;
  const button = document.createElement("button");
  button.dataset.stop = "play";
  el.append(button);
  document.body.append(el);
  const seen: unknown[] = [];
  el.addEventListener("mc-pressed", (event) => seen.push((event as CustomEvent<{ action: unknown }>).detail.action));
  return { el, button, seen };
}

describe("mc-seats-part", () => {
  it("raises its action when the route clicks the control inside, and carries no stop of its own", async () => {
    const { el, button, seen } = part({ type: "action", action: "play" });
    await el.updateComplete;
    button.click();
    expect(seen).toEqual([{ type: "action", action: "play" }]);
    expect(el.hasAttribute("data-stop")).toBe(false);
    expect(el.hasAttribute("tabindex")).toBe(false);
  });

  it("says nothing for a null action", async () => {
    const { el, button, seen } = part(null);
    await el.updateComplete;
    button.click();
    expect(seen).toEqual([]);
  });
});
