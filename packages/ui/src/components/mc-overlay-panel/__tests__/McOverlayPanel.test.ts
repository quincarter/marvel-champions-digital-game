import { afterEach, describe, expect, it } from "vitest";
import "../mc-overlay-panel";

afterEach(() => document.body.replaceChildren());

async function panel(setup: (el: HTMLElementTagNameMap["mc-overlay-panel"]) => void = () => undefined) {
  const el = document.createElement("mc-overlay-panel");
  el.innerHTML = '<button id="inside">go</button>';
  setup(el);
  document.body.append(el);
  await el.updateComplete;
  const dialog = el.shadowRoot!.querySelector("mc-dialog")!;
  await dialog.updateComplete;
  return { el, dialog };
}

describe("mc-overlay-panel", () => {
  it("is not a modal of its own: it composes mc-dialog in its panel variant, with its content slotted", async () => {
    const { el, dialog } = await panel((e) => (e.max = 1120));
    expect(dialog.getAttribute("variant")).toBe("panel");
    expect(dialog.querySelector("slot")).not.toBeNull();
    expect(dialog.width).toBe(1120);
    expect(el.style.getPropertyValue("--panel-max")).toBe("1120px");
  });

  it("is 640px wide by default", async () => {
    const { el, dialog } = await panel();
    expect(el.style.getPropertyValue("--panel-max")).toBe("640px");
    expect(dialog.width).toBe(640);
  });

  it("has the dialog's accessible contract: a modal dialog named by its label, focus moved in", async () => {
    const { dialog } = await panel((e) => (e.label = "Settings"));
    const box = dialog.shadowRoot!.querySelector(".box")!;
    expect(box.getAttribute("role")).toBe("dialog");
    expect(box.getAttribute("aria-modal")).toBe("true");
    expect(box.getAttribute("aria-label")).toBe("Settings");
    expect(dialog.shadowRoot!.querySelector(".grab")).toBeNull();
    expect(dialog.shadowRoot!.querySelector(".heading")).toBeNull();
  });

  it("wraps Tab inside the panel like any dialog, unless the host owns Tab", async () => {
    const { dialog } = await panel();
    const box = dialog.shadowRoot!.querySelector<HTMLElement>(".box")!;
    const inside = document.getElementById("inside") as HTMLButtonElement;
    inside.focus();
    const tab = () => new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true, composed: true });
    // happy-dom does not route events through slots: raised on the box, as a browser bubbles it there.
    const wrapped = tab();
    box.dispatchEvent(wrapped);
    expect(wrapped.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(inside);
    // The host (a pop-up scene with a focus route) cancels mc-dialog-tab and keeps the key.
    dialog.addEventListener("mc-dialog-tab", (event) => event.preventDefault());
    const owned = tab();
    box.dispatchEvent(owned);
    expect(owned.defaultPrevented).toBe(false);
  });

  it("is locked: a tap on the scrim does not dismiss, the screen has its own Back", async () => {
    const { dialog } = await panel();
    expect(dialog.locked).toBe(true);
  });

  it("hands border-box down through its own slot, so a full-width padded column fits the panel", async () => {
    const { el } = await panel();
    const css = (el.constructor as unknown as { styles: { cssText?: string }[] }).styles
      .map((s) => s.cssText ?? "")
      .join("");
    expect(css.slice(css.indexOf("slot {"))).toContain("box-sizing: border-box");
  });
});
