// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import "../mc-settings-page.js";
import type { McSettingsPage } from "../McSettingsPage.js";

afterEach(() => document.body.replaceChildren());

async function mount(): Promise<McSettingsPage> {
  const el = document.createElement("mc-settings-page");
  el.model = {
    phone: false,
    bar: { title: "Settings", backLabel: "Back", backGlyph: null, searchLabel: "Search", searchGlyph: null },
    searchOpen: false,
    search: { value: "", placeholder: "Search settings", clearLabel: "Clear" },
    tabs: [
      { id: "gameplay", label: "Gameplay" },
      { id: "cards", label: "Cards" },
    ],
    tab: "gameplay",
    tabGlyph: null,
    sections: [{ id: "a", title: "", rows: [] }],
    results: null,
  };
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-settings-page", () => {
  it("renders what it is given", async () => {
    const el = await mount();
    const root = el.shadowRoot!;
    for (const tag of ["mc-top-bar", "mc-tab-rail", "mc-search-toggle", "mc-settings-sections"])
      expect(root.querySelector(tag), tag).not.toBeNull();
    expect(root.querySelector("mc-search-field")).toBeNull();
    expect(el.scroller).not.toBeNull();
  });

  it("puts the search field where the tabs were, and results where the rows were", async () => {
    const el = await mount();
    el.model = { ...el.model!, searchOpen: true, results: { note: "Nothing matches", groups: [] } };
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector("mc-search-field")).not.toBeNull();
    expect(el.shadowRoot!.querySelector("mc-tab-rail")).toBeNull();
    expect(el.shadowRoot!.querySelector("mc-pause-results")).not.toBeNull();
    expect(el.shadowRoot!.querySelector("mc-settings-sections")).toBeNull();
  });

  it("says back, search and tab", async () => {
    const el = await mount();
    const heard = vi.fn();
    el.addEventListener("mc-settings", (event) => heard((event as CustomEvent).detail));
    const root = el.shadowRoot!;
    root.querySelector("mc-top-bar")!.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    root
      .querySelector("mc-search-toggle")!
      .dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    root
      .querySelector("mc-tab-rail")!
      .dispatchEvent(
        new CustomEvent("mc-activate", { detail: { key: "tab:cards", id: "cards" }, bubbles: true, composed: true }),
      );
    expect(heard.mock.calls).toEqual([[{ type: "back" }], [{ type: "search" }], [{ type: "tab", id: "cards" }]]);
  });
});
