// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import "@mc/ui";
import type { McDialog } from "@mc/ui";
import "../mc-mod-settings-sheet.js";
import { hear, mount, press, stop } from "../../shared/__tests__/test-mount.js";
import type { McModSettingsSheet } from "../McModSettingsSheet.js";

const sheet = {
  heading: "Hero Pack",
  kicker: "Mod settings",
  closeLabel: "Close",
  rows: [
    {
      kind: "switch" as const,
      id: "p1:fast",
      stop: "mod:p1:fast",
      title: "Fast mode",
      detail: "",
      state: "OFF",
      on: false,
      unavailable: false,
      action: { type: "mod-setting", pack: "p1", setting: "fast", value: true },
    },
  ],
};

describe("mc-mod-settings-sheet", () => {
  it("names the pack, lists its rows and draws nothing without a sheet", async () => {
    const el = await mount<McModSettingsSheet>("mc-mod-settings-sheet", { sheet });
    expect(el.shadowRoot!.querySelector("h2")!.textContent).toBe("Hero Pack");
    expect(el.shadowRoot!.querySelector(".kicker")!.textContent).toBe("Mod settings");
    expect(el.shadowRoot!.querySelector("mc-settings-list")).not.toBeNull();
    el.sheet = null;
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector("mc-dialog")).toBeNull();
    el.remove();
  });

  it("is a shared ink dialog named by the pack, whose own body is the scroller", async () => {
    const el = await mount<McModSettingsSheet>("mc-mod-settings-sheet", { sheet });
    const dialog = el.shadowRoot!.querySelector<McDialog>("mc-dialog")!;
    await dialog.updateComplete;
    expect(dialog.tone).toBe("ink");
    expect(dialog.label).toBe("Hero Pack");
    expect(el.scroller).toBe(dialog.shadowRoot!.querySelector(".body"));
    el.remove();
  });

  it("a tap on the scrim closes the sheet once, and Tab is left to the store's focus route", async () => {
    const el = await mount<McModSettingsSheet>("mc-mod-settings-sheet", { sheet });
    const dialog = el.shadowRoot!.querySelector<McDialog>("mc-dialog")!;
    await dialog.updateComplete;
    const heard = hear(el);
    const scrim = dialog.shadowRoot!.querySelector<HTMLElement>(".scrim")!;
    const at = { bubbles: true, composed: true, clientX: 5, clientY: 5, pointerId: 1, button: 0, pointerType: "touch" };
    scrim.dispatchEvent(new PointerEvent("pointerdown", at));
    scrim.dispatchEvent(new PointerEvent("pointerup", at));
    expect(heard).toEqual([{ type: "mod-settings-close" }]);
    const tab = new CustomEvent("mc-dialog-tab", { bubbles: true, composed: true, cancelable: true });
    expect(dialog.dispatchEvent(tab)).toBe(false);
    el.remove();
  });

  it("Close is the settings-close stop and says so", async () => {
    const el = await mount<McModSettingsSheet>("mc-mod-settings-sheet", { sheet });
    const heard = hear(el);
    press(stop(el, "settings-close"));
    expect(heard).toEqual([{ type: "mod-settings-close" }]);
    el.remove();
  });

  it("a row's press arrives as the mod-setting event the flow saves", async () => {
    const el = await mount<McModSettingsSheet>("mc-mod-settings-sheet", { sheet });
    const heard = hear(el);
    el.shadowRoot!.querySelector("mc-settings-list")!.dispatchEvent(
      new CustomEvent("mc-pressed", {
        detail: { action: sheet.rows[0]!.action },
        bubbles: true,
        composed: true,
      }),
    );
    expect(heard).toEqual([{ type: "mod-setting", pack: "p1", setting: "fast", value: true }]);
    el.remove();
  });
});
