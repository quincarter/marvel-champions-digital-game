// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import "../mc-controls-page.js";
import type { McControlsPage } from "../McControlsPage.js";

afterEach(() => document.body.replaceChildren());

/** The shell's own bar: the pages compose `mc-settings-shell`, which holds it. */
const bar = (el: HTMLElement): HTMLElement =>
  el.shadowRoot!.querySelector("mc-settings-shell")!.shadowRoot!.querySelector<HTMLElement>("mc-top-bar")!;

async function mount(): Promise<McControlsPage> {
  const el = document.createElement("mc-controls-page");
  el.model = {
    phone: false,
    bar: { title: "Controls", backLabel: "Back", backGlyph: null },
    tabs: [
      { id: "controller", label: "Controller" },
      { id: "keyboard", label: "Keyboard" },
    ],
    tab: "keyboard",
    status: { connected: false, text: "No controller connected" },
    diagram: null,
    settings: [],
    sections: [{ id: "s", title: "Keys", rows: [] }],
    footer: { labels: ["Remap keys"], reason: "Coming soon" },
  };
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-controls-page", () => {
  it("renders what it is given", async () => {
    const el = await mount();
    const root = el.shadowRoot!;
    expect(bar(el)).not.toBeNull();
    for (const tag of ["mc-tab-rail", "mc-controls-status", "mc-controls-settings", "mc-controls-list"])
      expect(root.querySelector(tag), tag).not.toBeNull();
    expect(root.querySelector("mc-controls-diagram")).toBeNull();
    expect(root.querySelector("mc-button")!.hasAttribute("disabled")).toBe(true);
    expect(el.scroller).not.toBeNull();
  });

  it("says back from the bar and tab from the rail", async () => {
    const el = await mount();
    const heard = vi.fn();
    el.addEventListener("mc-controls", (event) => heard((event as CustomEvent).detail));
    bar(el).dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    el.shadowRoot!.querySelector("mc-tab-rail")!.dispatchEvent(
      new CustomEvent("mc-activate", {
        detail: { key: "tab:controller", id: "controller" },
        bubbles: true,
        composed: true,
      }),
    );
    expect(heard.mock.calls).toEqual([[{ type: "back" }], [{ type: "tab", id: "controller" }]]);
  });

  it("takes only a tab it drew, and leaves a foreign or malformed activation to bubble", async () => {
    const el = await mount();
    const heard = vi.fn();
    const bubbled = vi.fn();
    el.addEventListener("mc-controls", (event) => heard((event as CustomEvent).detail));
    el.addEventListener("mc-activate", bubbled);
    const rail = el.shadowRoot!.querySelector("mc-tab-rail")!;
    for (const detail of [{ id: "nope" }, { id: 7 }, {}]) {
      rail.dispatchEvent(new CustomEvent("mc-activate", { detail, bubbles: true, composed: true }));
    }
    expect(heard).not.toHaveBeenCalled();
    expect(bubbled).toHaveBeenCalledTimes(3);
  });

  it("does not take a press from the bar's slotted header for Back", async () => {
    const el = await mount();
    const heard = vi.fn();
    el.addEventListener("mc-controls", (event) => heard((event as CustomEvent).detail));
    const shell = el.shadowRoot!.querySelector("mc-settings-shell")!;
    const extra = document.createElement("button");
    extra.slot = "end";
    shell.append(extra);
    extra.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    expect(heard).not.toHaveBeenCalled();
  });
});
