// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import "../mc-settings-resolution.js";
import type { McSettingsResolution } from "../McSettingsResolution.js";

afterEach(() => document.body.replaceChildren());

async function mount(): Promise<McSettingsResolution> {
  const el = document.createElement("mc-settings-resolution");
  el.input = {
    title: "Resolution",
    detail: "d",
    picked: "1280 x 720",
    applyLabel: "Apply",
    pending: false,
    open: false,
    options: [
      { label: "1280 x 720", selected: true },
      { label: "1920 x 1080", selected: false },
    ],
  };
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-settings-resolution", () => {
  it("renders what it is given", async () => {
    const el = await mount();
    const root = el.shadowRoot!;
    expect(root.querySelector("[data-stop='row:resolution:field']")).not.toBeNull();
    expect(root.querySelector("[data-stop='row:resolution:apply']")!.hasAttribute("disabled")).toBe(true);
    expect(root.querySelector(".list")).toBeNull();
  });

  it("lists the sizes when open, marks the picked one, and says which was pressed", async () => {
    const el = await mount();
    el.input = { ...el.input!, open: true, pending: true };
    await el.updateComplete;
    const options = [...el.shadowRoot!.querySelectorAll("[role='option']")];
    expect(options.map((o) => o.getAttribute("aria-selected"))).toEqual(["true", "false"]);
    expect(options.map((o) => o.getAttribute("data-stop"))).toEqual(["list:0", "list:1"]);
    const heard = vi.fn();
    el.addEventListener("mc-settings", (event) => heard((event as CustomEvent).detail));
    options[1]!.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    expect(heard).toHaveBeenCalledWith({ type: "press", key: "list:1" });
  });
});
