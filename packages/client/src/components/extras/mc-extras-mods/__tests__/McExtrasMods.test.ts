// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import "../mc-extras-mods.js";

afterEach(() => document.body.replaceChildren());

describe("mc-extras-mods", () => {
  it("says the empty line with no rows", async () => {
    const el = document.createElement("mc-extras-mods");
    el.empty = "No installed mod has settings.";
    document.body.append(el);
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector("mc-empty-state")).not.toBeNull();
    expect(el.shadowRoot!.querySelector("mc-settings-list")).toBeNull();
  });

  it("relays a switch press as one mc-extras mod-setting event, with the stop on the row", async () => {
    const el = document.createElement("mc-extras-mods");
    el.rows = [
      { kind: "heading", id: "p:heading", text: "Pack" },
      {
        kind: "switch",
        id: "p:hard",
        stop: "mod:p:hard",
        title: "Hard mode",
        detail: "",
        state: "OFF",
        on: false,
        unavailable: false,
        action: { type: "mod-setting", pack: "p", setting: "hard", value: true },
      },
    ];
    document.body.append(el);
    await el.updateComplete;
    const list = el.shadowRoot!.querySelector("mc-settings-list")!;
    await (list as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    const row = list.shadowRoot!.querySelector<HTMLElement>("mc-switch-row")!;
    expect(row.dataset.stop).toBe("mod:p:hard");
    const heard = vi.fn();
    el.addEventListener("mc-extras", (event) => heard(event.detail));
    row.click();
    expect(heard).toHaveBeenCalledWith({ type: "mod-setting", pack: "p", setting: "hard", value: true });
  });
});
