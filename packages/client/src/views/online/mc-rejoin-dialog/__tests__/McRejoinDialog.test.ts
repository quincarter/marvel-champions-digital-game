// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-rejoin-dialog.js";
import { collectStops } from "../../../../dom/element-stops.js";

afterEach(() => document.body.replaceChildren());

async function mount() {
  const el = document.createElement("mc-rejoin-dialog");
  el.model = { title: "Rejoining", line: "Rejoining room ABC123…", cancelLabel: "Cancel", cancelGlyph: null };
  document.body.append(el);
  await el.updateComplete;
  for (let pass = 0; pass < 3; pass++)
    for (const child of el.shadowRoot!.querySelectorAll<HTMLElement & { updateComplete?: Promise<unknown> }>("*"))
      await child.updateComplete;
  const seen: unknown[] = [];
  el.addEventListener("mc-rejoin", (event) => seen.push(event.detail));
  return { el, seen };
}

describe("mc-rejoin-dialog", () => {
  it("says the line and offers Cancel as its one stop", async () => {
    const { el } = await mount();
    expect(el.shadowRoot!.querySelector(".line")!.textContent).toBe("Rejoining room ABC123…");
    expect(collectStops(el).map((stop) => stop.key)).toEqual(["cancel"]);
  });

  it("cancels from the button and from the scrim", async () => {
    const { el, seen } = await mount();
    collectStops(el)[0]!.element.click();
    el.shadowRoot!.querySelector("mc-dialog")!.dispatchEvent(new CustomEvent("mc-dialog-dismiss", { bubbles: true }));
    expect(seen).toEqual([{ type: "cancel" }, { type: "cancel" }]);
  });
});
