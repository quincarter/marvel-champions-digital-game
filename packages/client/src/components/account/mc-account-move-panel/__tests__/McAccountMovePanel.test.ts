// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import type { AccountEventDetail } from "../../shared/account-events.types.js";
import "../mc-account-move-panel.js";

afterEach(() => document.body.replaceChildren());

describe("mc-account-move-panel", () => {
  it("draws the words and sends each enabled button's action", async () => {
    const el = document.createElement("mc-account-move-panel");
    el.model = {
      heading: "Move",
      lines: ["One", "Two"],
      buttons: [
        { action: "deliver", label: "Add", primary: true },
        { action: "cancel", label: "Cancel", disabled: true },
      ],
      status: { tone: "error", text: "No" },
    };
    const seen: AccountEventDetail[] = [];
    el.addEventListener("mc-account", (event) => seen.push(event.detail));
    document.body.append(el);
    await el.updateComplete;
    for (const node of el.shadowRoot!.querySelectorAll("mc-button")) node.dispatchEvent(new CustomEvent("mc-press"));
    expect(seen).toEqual([{ type: "move", action: "deliver" }]);
    expect(el.shadowRoot!.textContent).toContain("Two");
    expect(el.shadowRoot!.querySelector('.status[data-tone="error"]')!.textContent).toBe("No");
  });
});
