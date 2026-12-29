// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import { bindStopFocus, composedContains, deepActiveElement, focusStopElement } from "../../../../dom/element-stops.js";
import "../mc-settings-sections.js";
import type { McSettingsSections } from "../McSettingsSections.js";

afterEach(() => document.body.replaceChildren());

async function mount(): Promise<McSettingsSections> {
  const el = document.createElement("mc-settings-sections");
  el.sections = [
    {
      id: "a",
      title: "Table",
      rows: [
        { kind: "switch", id: "sound", title: "Sound", detail: "d", state: "ON", on: true, unavailable: false },
        {
          kind: "choice",
          id: "card-size",
          title: "Card size",
          detail: "d",
          selected: "large",
          tiles: false,
          options: [
            { value: "small", label: "Small" },
            { value: "large", label: "Large" },
          ],
        },
        {
          kind: "choice",
          id: "guide-level",
          title: "Guide",
          detail: "",
          selected: "full",
          tiles: true,
          options: [{ value: "full", label: "Full", detail: "Every step" }],
        },
      ],
    },
    { id: "b", title: "", rows: [] },
  ];
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-settings-sections", () => {
  it("renders what it is given", async () => {
    const el = await mount();
    const root = el.shadowRoot!;
    expect(root.querySelectorAll("mc-section-heading").length).toBe(1);
    const sw = root.querySelector("mc-switch-row")!;
    expect(sw.getAttribute("data-stop")).toBe("row:sound");
    const segments = [...root.querySelectorAll("mc-segments")] as unknown as {
      options: { stop: string; selected: boolean }[];
      look: string;
    }[];
    expect(segments[0]!.options.map((o) => o.stop)).toEqual(["row:card-size:small", "row:card-size:large"]);
    expect(segments[0]!.options[1]!.selected).toBe(true);
    expect(segments[1]!.look).toBe("tile");
    expect(el.rowElement("card-size")).not.toBeNull();
  });

  it("says press with the control key as one mc-settings event", async () => {
    const el = await mount();
    const heard = vi.fn();
    el.addEventListener("mc-settings", (event) => heard((event as CustomEvent).detail));
    el.shadowRoot!.querySelector("mc-switch-row")!.dispatchEvent(
      new CustomEvent("mc-pressed", {
        detail: { action: { type: "press", key: "sound" }, hold: false },
        bubbles: true,
        composed: true,
      }),
    );
    expect(heard).toHaveBeenCalledWith({ type: "press", key: "sound" });
  });

  it("hangs a choice's download offer under its row, only when there is one", async () => {
    const el = await mount();
    const root = el.shadowRoot!;
    expect(root.querySelector("mc-settings-offer")).toBeNull();
    el.sections = [
      {
        id: "a",
        title: "",
        rows: [
          {
            kind: "choice",
            id: "core-art",
            title: "Card art style",
            detail: "d",
            selected: "v2",
            tiles: false,
            options: [{ value: "v2", label: "Version 2" }],
            offer: { text: "t", notice: "", download: { label: "Download" }, wifi: null, progress: null },
          },
        ],
      },
    ];
    await el.updateComplete;
    const offer = root.querySelector("mc-settings-offer")!;
    expect(offer.previousElementSibling).toBe(el.rowElement("core-art"));
    await offer.updateComplete;
    const heard = vi.fn();
    el.addEventListener("mc-settings", (event) => heard((event as CustomEvent).detail));
    offer.shadowRoot!.querySelector<HTMLElement>("[data-stop='row:core-art:download']")!.click();
    expect(heard).toHaveBeenCalledExactlyOnceWith({ type: "press", key: "core-art:download" });
  });

  it("draws a layouts row with the picker and says which layout was pressed", async () => {
    const el = await mount();
    el.sections = [
      {
        id: "a",
        title: "",
        rows: [
          {
            kind: "layouts",
            id: "table-layout",
            title: "Layout",
            detail: "d",
            choices: [{ id: "one", name: "One", about: "First", picture: [], selected: true }],
            language: "en",
          },
        ],
      },
    ];
    await el.updateComplete;
    const heard = vi.fn();
    el.addEventListener("mc-settings", (event) => heard((event as CustomEvent).detail));
    const picker = el.shadowRoot!.querySelector("mc-settings-layouts")!.shadowRoot!.querySelector("mc-layout-picker")!;
    await picker.updateComplete;
    const tile = picker.shadowRoot!.querySelector("mc-press-card")!;
    expect(tile.getAttribute("data-stop")).toBe("row:table-layout:one");
    expect(el.rowElement("table-layout")).not.toBeNull();
    tile.click();
    expect(heard).toHaveBeenCalledExactlyOnceWith({ type: "press", key: "table-layout:one" });
  });

  it("moves the focus from a download offer to the picked option when the offer goes", async () => {
    const row = {
      kind: "choice",
      id: "core-art",
      title: "Card art style",
      detail: "d",
      selected: "v2",
      tiles: false,
      options: [
        { value: "original", label: "Official" },
        { value: "v2", label: "Version 2" },
      ],
    } as const;
    const offer = { text: "t", notice: "", download: { label: "Download" }, wifi: null, progress: null };
    const el = document.createElement("mc-settings-sections");
    el.sections = [{ id: "cards", title: "", rows: [{ ...row, offer }] }];
    document.body.append(el);
    await el.updateComplete;
    const button = el.shadowRoot!.querySelector("mc-settings-offer")!;
    await button.updateComplete;
    await vi.waitFor(() => {
      focusStopElement(button.shadowRoot!.querySelector<HTMLElement>("[data-stop='row:core-art:download']")!);
      expect(composedContains(button, deepActiveElement()!)).toBe(true);
    });
    // What Settings' focus route follows.
    const focused: string[] = [];
    bindStopFocus(document.body, (key) => focused.push(key));
    el.sections = [{ id: "cards", title: "", rows: [row] }];
    await vi.waitFor(() => expect(focused.at(-1)).toBe("row:core-art:v2"));
  });
});
