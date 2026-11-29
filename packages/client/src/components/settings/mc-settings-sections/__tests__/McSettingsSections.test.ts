// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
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
});
