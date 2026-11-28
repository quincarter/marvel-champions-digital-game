// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-inspect-actions";
import type { InspectEventDetail } from "../../shared/inspect-events.types";
import type { InspectActionsInput } from "../../shared/inspect.types";

afterEach(() => document.body.replaceChildren());

async function actions(input: InspectActionsInput) {
  const el = document.createElement("mc-inspect-actions");
  el.input = input;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-inspect-actions", () => {
  it("draws a stop per button, with the cost beside Play and a disabled one kept in place with its reason", async () => {
    const el = await actions({
      stack: false,
      note: null,
      buttons: [
        { id: "play", label: "Play it", kind: "primary", value: "3", big: true },
        { id: "pay", label: "Use as resource", kind: "onInk", big: false, disabled: "Open a card to pay for first" },
      ],
    });
    const buttons = [...el.shadowRoot!.querySelectorAll("mc-button")];
    expect(buttons.map((b) => b.getAttribute("data-stop"))).toEqual(["play", "pay"]);
    expect(buttons[0]!.label).toBe("Play it 3");
    expect(buttons[1]!.disabled).toBe(true);
    expect(buttons[1]!.reason).toBe("Open a card to pay for first");
  });

  it("says which action was pressed", async () => {
    const el = await actions({
      stack: true,
      note: null,
      buttons: [{ id: "ability:0", label: "Use it", kind: "primary", big: false }],
    });
    const seen: InspectEventDetail[] = [];
    el.addEventListener("mc-inspect-page", (e) => seen.push(e.detail));
    el.shadowRoot!.querySelector("mc-button")!.dispatchEvent(
      new CustomEvent("mc-press", { bubbles: true, composed: true }),
    );
    expect(seen).toEqual([{ type: "action", id: "ability:0" }]);
    expect(el.shadowRoot!.querySelector(".buttons")!.hasAttribute("data-stack")).toBe(true);
  });

  it("draws the note, and no buttons, when the card cannot be chosen", async () => {
    const el = await actions({ stack: false, note: "Captain Marvel is already at the table", buttons: [] });
    expect(el.shadowRoot!.querySelector(".note")!.textContent).toContain("already at the table");
    expect(el.shadowRoot!.querySelector("mc-button")).toBeNull();
  });
});
