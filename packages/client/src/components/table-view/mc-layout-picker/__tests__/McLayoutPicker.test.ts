// @vitest-environment happy-dom
import "@mc/ui";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LayoutChoice } from "../../../../view/table-view-model.js";
import "../mc-layout-picker.js";
import type { McLayoutPicker } from "../McLayoutPicker.js";

afterEach(() => document.body.replaceChildren());

const choice = (id: string, selected: boolean): LayoutChoice => ({
  id,
  name: `Name ${id}`,
  about: `About ${id}`,
  picture: [{ d: "M0 0H120V76H0Z", fill: "ink" }],
  selected,
});

async function mount(prefix?: string): Promise<McLayoutPicker> {
  const el = document.createElement("mc-layout-picker");
  if (prefix) el.stopPrefix = prefix;
  el.choices = [choice("one", false), choice("two", true)];
  document.body.append(el);
  await el.updateComplete;
  await Promise.all([...el.shadowRoot!.querySelectorAll("mc-press-card")].map((tile) => tile.updateComplete));
  return el;
}

const tiles = (el: McLayoutPicker) => [...el.shadowRoot!.querySelectorAll("mc-press-card")];

describe("mc-layout-picker", () => {
  it("draws a tile per layout, the one in use pressed", async () => {
    const el = await mount();
    expect(tiles(el).map((tile) => tile.getAttribute("data-stop"))).toEqual(["layout:one", "layout:two"]);
    expect(tiles(el).map((tile) => tile.getAttribute("aria-pressed"))).toEqual(["false", "true"]);
    expect(tiles(el)[0]!.textContent).toContain("Name one");
    expect(tiles(el)[0]!.querySelector("svg path")!.getAttribute("class")).toBe("ink");
  });

  it("says which layout was pressed, with the owner's prefix on the stops", async () => {
    const el = await mount("row:table-layout:");
    const heard = vi.fn();
    el.addEventListener("mc-pressed", (event) => heard(event.detail.action));
    expect(tiles(el)[0]!.getAttribute("data-stop")).toBe("row:table-layout:one");
    tiles(el)[0]!.click();
    expect(heard).toHaveBeenCalledExactlyOnceWith({ type: "layout", id: "one" });
  });
});
