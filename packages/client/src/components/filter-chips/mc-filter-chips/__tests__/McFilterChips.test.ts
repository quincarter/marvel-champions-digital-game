// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import "../mc-filter-chips.js";
import type { McFilterChips } from "../McFilterChips.js";
import type { FilterChip } from "../mc-filter-chips.types.js";

afterEach(() => document.body.replaceChildren());

async function mount(
  chips: FilterChip[] = [
    { id: "all", label: "All" },
    { id: "ally", label: "Allies" },
  ],
  selected = "ally",
) {
  const el = document.createElement("mc-filter-chips") as McFilterChips;
  el.heading = "Filter";
  el.chips = chips;
  el.selected = selected;
  el.stopPrefix = "type:";
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const buttons = (el: McFilterChips) => [
  ...el.shadowRoot!.querySelectorAll<HTMLElement & { selected: boolean }>("mc-button"),
];

describe("mc-filter-chips", () => {
  it("stops are <prefix><id>, the chosen chip is selected, and a press says only its id", async () => {
    const el = await mount();
    expect(buttons(el).map((b) => b.dataset.stop)).toEqual(["type:all", "type:ally"]);
    expect(buttons(el).map((b) => b.selected)).toEqual([false, true]);
    const heard = vi.fn();
    el.addEventListener("mc-filter-pick", (event) => heard(event.detail));
    buttons(el)[0]!.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    expect(heard).toHaveBeenCalledWith({ id: "all" });
  });

  it("keeps a chip node when the list changes around it, keyed by id", async () => {
    const el = await mount();
    const ally = buttons(el)[1]!;
    el.chips = [
      { id: "event", label: "Events" },
      { id: "all", label: "All" },
      { id: "ally", label: "Allies" },
    ];
    await el.updateComplete;
    expect(buttons(el).map((b) => b.dataset.stop)).toEqual(["type:event", "type:all", "type:ally"]);
    expect(buttons(el)[2]).toBe(ally);
  });

  it("draws no heading when it has none, and takes each chip's own on / off for a group where several are on", async () => {
    const el = await mount(
      [
        { id: "cost:1", label: "1", selected: true },
        { id: "cost:2", label: "2", selected: true },
        { id: "cost:3", label: "3" },
      ],
      "",
    );
    expect(el.shadowRoot!.querySelector(".heading")).not.toBeNull();
    el.heading = "";
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector(".heading")).toBeNull();
    expect(buttons(el).map((b) => b.selected)).toEqual([true, true, false]);
  });
});
