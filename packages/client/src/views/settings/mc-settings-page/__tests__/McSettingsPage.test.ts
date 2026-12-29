// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import "../mc-settings-page.js";
import { LAYOUT_OPTIONS_CHANGE } from "../../../../table-layouts/table-layout.js";
import type { McSettingsPage } from "../McSettingsPage.js";

afterEach(() => document.body.replaceChildren());

/** The shell's own bar: the pages compose `mc-settings-shell`, which holds it. */
const bar = (el: HTMLElement): HTMLElement =>
  el.shadowRoot!.querySelector("mc-settings-shell")!.shadowRoot!.querySelector<HTMLElement>("mc-top-bar")!;

async function mount(): Promise<McSettingsPage> {
  const el = document.createElement("mc-settings-page");
  el.model = {
    phone: false,
    hints: true,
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
    expect(bar(el)).not.toBeNull();
    for (const tag of ["mc-tab-rail", "mc-search-toggle", "mc-settings-sections"])
      expect(root.querySelector(tag), tag).not.toBeNull();
    // Tabs on the ink bar, joined to the paper page under them.
    expect(root.querySelector("mc-tab-rail")!.look).toBe("page");
    expect(root.querySelector("mc-search-field")).toBeNull();
    expect(el.scroller).not.toBeNull();
  });

  it("puts the search field where the tabs were, and results where the rows were", async () => {
    const el = await mount();
    el.model = { ...el.model!, searchOpen: true, results: { note: "Nothing matches", groups: [] } };
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector("mc-search-field")).not.toBeNull();
    expect(el.shadowRoot!.querySelector("mc-tab-rail")).toBeNull();
    expect(el.shadowRoot!.querySelector("mc-search-results")).not.toBeNull();
    expect(el.shadowRoot!.querySelector("mc-settings-sections")).toBeNull();
  });

  it("keeps the row a search landed on in view as a layout's options come in over it, until the player moves", async () => {
    const el = await mount();
    // The dialog has taken the focus it takes as it opens.
    await new Promise((done) => requestAnimationFrame(done));
    const row = document.createElement("div");
    row.scrollIntoView = vi.fn();
    el.shadowRoot!.querySelector("mc-settings-sections")!.rowElement = () => row;
    const optionsCome = async (): Promise<void> => {
      el.dispatchEvent(new CustomEvent(LAYOUT_OPTIONS_CHANGE));
      await new Promise((done) => requestAnimationFrame(done));
    };
    el.showRow("table-density");
    await optionsCome();
    expect(row.scrollIntoView).toHaveBeenCalledTimes(2);
    // Another layout picked later, by pad: the page stays where the player is.
    await optionsCome();
    expect(row.scrollIntoView).toHaveBeenCalledTimes(2);
    row.scrollIntoView = vi.fn();
    el.showRow("table-density");
    // By pad, which raises no key: the focus moves, or the scene scrolls.
    el.dispatchEvent(new Event("focusin"));
    await optionsCome();
    expect(row.scrollIntoView).toHaveBeenCalledTimes(1);
    el.showRow("table-density");
    el.endLanding();
    await optionsCome();
    expect(row.scrollIntoView).toHaveBeenCalledTimes(2);
  });

  it("says back, search and tab", async () => {
    const el = await mount();
    const heard = vi.fn();
    el.addEventListener("mc-settings", (event) => heard((event as CustomEvent).detail));
    const root = el.shadowRoot!;
    bar(el).shadowRoot!.querySelector<HTMLElement>('[data-stop="back"]')!.click();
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

  it("hears a search result through the neutral list as its own result event, and asks the sections to show the picked size", async () => {
    const el = await mount();
    el.model = {
      ...el.model!,
      searchOpen: true,
      results: {
        note: "",
        groups: [
          {
            id: "settings",
            title: "Settings",
            rows: [
              {
                kind: "link",
                row: {
                  stop: "result:sound",
                  title: "Sound",
                  detail: "",
                  variant: "result",
                  action: { type: "result", id: "sound" },
                },
              },
            ],
          },
        ],
      },
    };
    await el.updateComplete;
    const list = el.shadowRoot!.querySelector("mc-search-results")!;
    await list.updateComplete;
    const heard = vi.fn();
    el.addEventListener("mc-settings", (event) => heard((event as CustomEvent).detail));
    list.shadowRoot!.querySelector<HTMLElement>('[data-stop="result:sound"]')!.click();
    expect(heard.mock.calls).toEqual([[{ type: "result", id: "sound" }]]);
    el.model = { ...el.model!, searchOpen: false, results: null };
    await el.updateComplete;
    const sections = el.shadowRoot!.querySelector("mc-settings-sections") as HTMLElement & {
      showPickedResolution(): void;
    };
    const spy = vi.spyOn(sections, "showPickedResolution");
    el.showPickedResolution();
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
