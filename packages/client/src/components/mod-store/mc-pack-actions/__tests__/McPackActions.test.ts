// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-pack-actions.js";
import { hear, mount, press, stop } from "../../shared/__tests__/test-mount.js";
import type { McPackActions } from "../McPackActions.js";

describe("mc-pack-actions", () => {
  it("draws a button per action under the key action:<id>, and raises pack-action when one is pressed", async () => {
    const el = await mount<McPackActions>("mc-pack-actions", {
      actions: [
        { id: "install", label: "Install", kind: "primary", enabled: true },
        { id: "remove", label: "Remove", kind: "secondary", enabled: true },
      ],
    });
    const heard = hear(el);
    press(stop(el, "action:install"));
    press(stop(el, "action:remove"));
    expect(heard).toEqual([
      { type: "pack-action", action: "install" },
      { type: "pack-action", action: "remove" },
    ]);
    expect(stop(el, "action:install").getAttribute("data-key")).toBe("action:install");
    el.remove();
  });

  it("draws the gear only when one is given, and relays its press as mod-settings", async () => {
    const el = await mount<McPackActions>("mc-pack-actions", { actions: [] });
    expect(el.shadowRoot!.querySelector("mc-icon-button")).toBeNull();
    el.gear = { pack: "p1", label: "Mod settings" };
    await el.updateComplete;
    const gear = stop<HTMLElement & { icon: string }>(el, "gear");
    expect(gear.localName).toBe("mc-icon-button");
    expect(gear.icon).toBe("gear");
    expect(gear.getAttribute("data-key")).toBe("gear");
    const heard = hear(el);
    gear.click();
    expect(heard).toEqual([{ type: "mod-settings", pack: "p1" }]);
    el.remove();
  });

  it("keeps an unavailable button in place, dimmed, with its reason, and a press does nothing", async () => {
    const el = await mount<McPackActions>("mc-pack-actions", {
      actions: [{ id: "install", label: "Install", kind: "primary", enabled: false, reason: "Needs a newer app" }],
    });
    const button = stop<HTMLElement & { disabled: boolean; reason: string }>(el, "action:install");
    expect(button.disabled).toBe(true);
    expect(button.reason).toBe("Needs a newer app");
    const heard = hear(el);
    press(button);
    expect(heard).toEqual([]);
    el.remove();
  });

  it("keys each button by its action id: Remove's confirmation never reuses Remove's element, and Cancel keeps its own", async () => {
    const el = await mount<McPackActions>("mc-pack-actions", {
      actions: [
        { id: "remove", label: "Remove", kind: "secondary", enabled: true },
        { id: "cancel-remove", label: "Cancel", kind: "secondary", enabled: true },
      ],
    });
    const remove = stop(el, "action:remove");
    const cancel = stop(el, "action:cancel-remove");
    el.actions = [
      { id: "confirm-remove", label: "Remove it", kind: "primary", enabled: true },
      { id: "cancel-remove", label: "Cancel", kind: "secondary", enabled: true },
    ];
    await el.updateComplete;
    expect(stop(el, "action:cancel-remove")).toBe(cancel);
    expect(stop(el, "action:confirm-remove")).not.toBe(remove);
    expect(remove.isConnected).toBe(false);
    el.remove();
  });

  it("resolves a press against the current list: a button that was just disabled does nothing before it has redrawn", async () => {
    const el = await mount<McPackActions>("mc-pack-actions", {
      actions: [{ id: "install", label: "Install", kind: "primary", enabled: true }],
    });
    const heard = hear(el);
    const button = stop(el, "action:install");
    el.actions = [{ id: "install", label: "Install", kind: "primary", enabled: false, reason: "Busy" }];
    press(button);
    expect(heard).toEqual([]);
    el.remove();
  });
});
