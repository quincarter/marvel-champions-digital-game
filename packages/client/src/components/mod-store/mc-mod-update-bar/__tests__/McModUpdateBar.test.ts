// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-mod-update-bar.js";
import { hear, mount, press, stop } from "../../shared/__tests__/test-mount.js";
import type { McModUpdateBar } from "../McModUpdateBar.js";

describe("mc-mod-update-bar", () => {
  it("says its words and offers Update all, which raises update-all", async () => {
    const el = await mount<McModUpdateBar>("mc-mod-update-bar", {
      bar: {
        text: "2 installed packs have updates.",
        fraction: null,
        action: { id: "update-all", label: "Update all", enabled: true },
        show: null,
      },
    });
    expect(el.shadowRoot!.querySelector(".text")!.textContent).toBe("2 installed packs have updates.");
    const heard = hear(el);
    const button = stop<HTMLElement & { label: string }>(el, "update-all");
    expect(button.label).toBe("↑ Update all");
    press(button);
    expect(heard).toEqual([{ type: "update-all", action: "update-all" }]);
    el.remove();
  });

  it("shows a run's progress and Stop, and Show them under its own key", async () => {
    const el = await mount<McModUpdateBar>("mc-mod-update-bar", {
      bar: {
        text: "Updating 1 of 2: Wolverine",
        fraction: 0.5,
        action: { id: "stop", label: "Stop", enabled: true },
        show: { id: "show-failed", label: "Show them", enabled: true },
      },
    });
    expect(el.shadowRoot!.querySelector("mc-progress-bar")!.getAttribute("aria-valuenow")).toBe("50");
    const heard = hear(el);
    press(stop(el, "update-all-show"));
    press(stop(el, "update-all"));
    expect(heard).toEqual([
      { type: "update-all", action: "show-failed" },
      { type: "update-all", action: "stop" },
    ]);
    el.remove();
  });

  it("does nothing when a disabled button is pressed", async () => {
    const el = await mount<McModUpdateBar>("mc-mod-update-bar", {
      bar: {
        text: "Stopping after this one",
        fraction: 0.2,
        action: { id: "stop", label: "Stop", enabled: false },
        show: null,
      },
    });
    const heard = hear(el);
    press(stop(el, "update-all"));
    expect(heard).toEqual([]);
    el.remove();
  });

  it("offers the install side's buttons after the update ones, each its own stop, and raises bulk", async () => {
    const el = await mount<McModUpdateBar>("mc-mod-update-bar", {
      bar: {
        text: "2 packs shown are not installed (3.0 MB to download).",
        fraction: null,
        action: null,
        show: null,
        bulk: [
          { id: "install-all", label: "Install all (2)", enabled: true },
          { id: "select", label: "Select", enabled: false },
        ],
      },
    });
    const all = stop<HTMLElement & { label: string }>(el, "bulk-install-all");
    expect(all.label).toBe("+ Install all (2)");
    const heard = hear(el);
    press(all);
    press(stop(el, "bulk-select"));
    expect(heard).toEqual([{ type: "bulk", action: "install-all" }]);
    el.remove();
  });

  it("in Select mode shows Install selected, Select all and Cancel, and Install selected waits for a pick", async () => {
    const el = await mount<McModUpdateBar>("mc-mod-update-bar", {
      bar: {
        text: "Pick the packs you want, then install them.",
        fraction: null,
        action: null,
        show: null,
        bulk: [
          { id: "install-selected", label: "Install selected (0)", enabled: false },
          { id: "select-all", label: "Select all", enabled: true },
          { id: "select-cancel", label: "Cancel", enabled: true },
        ],
      },
    });
    const heard = hear(el);
    press(stop(el, "bulk-install-selected"));
    press(stop(el, "bulk-select-toggle"));
    press(stop(el, "bulk-select-cancel"));
    expect(heard).toEqual([
      { type: "bulk", action: "select-all" },
      { type: "bulk", action: "select-cancel" },
    ]);
    el.remove();
  });

  it("draws nothing without a bar", async () => {
    const el = await mount<McModUpdateBar>("mc-mod-update-bar");
    expect(el.shadowRoot!.children.length).toBe(0);
    el.remove();
  });
});
