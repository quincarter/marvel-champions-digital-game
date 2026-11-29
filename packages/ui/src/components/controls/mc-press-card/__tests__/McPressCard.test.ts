import { afterEach, describe, expect, it } from "vitest";
import "../mc-press-card";
import { McPressCardStyles } from "../mc-press-card.styles";

afterEach(() => document.body.replaceChildren());

describe("mc-press-card", () => {
  it("slots its content and reflects the chosen and dim states as attributes", async () => {
    const el = document.createElement("mc-press-card");
    el.selected = true;
    el.dim = true;
    el.innerHTML = "<span>Standard</span>";
    document.body.append(el);
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector("slot")).not.toBeNull();
    expect(el.hasAttribute("selected")).toBe(true);
    expect(el.hasAttribute("dim")).toBe(true);
  });

  it("announces its chosen state as a toggle button, from the shared selectable contract", async () => {
    const el = document.createElement("mc-press-card");
    document.body.append(el);
    await el.updateComplete;
    expect(el.getAttribute("role")).toBe("button");
    expect(el.getAttribute("aria-pressed")).toBe("false");
    el.selected = true;
    await el.updateComplete;
    expect(el.getAttribute("aria-pressed")).toBe("true");
  });

  it("raises its action on a press, and its hold action on inspect()", async () => {
    const el = document.createElement("mc-press-card");
    el.action = "a";
    el.holdAction = "b";
    document.body.append(el);
    await el.updateComplete;
    const seen: unknown[] = [];
    el.addEventListener("mc-pressed", (e) => seen.push(e.detail));
    el.click();
    el.inspect();
    expect(seen).toEqual([
      { action: "a", hold: false },
      { action: "b", hold: true },
    ]);
  });

  it("takes its padding from --press-card-pad, so art can run to the frame", () => {
    const css = McPressCardStyles.map((sheet) => sheet.cssText).join("");
    expect(css).toContain("padding: var(--press-card-pad, 8px 10px)");
    expect(css).toContain("height: var(--press-card-inner-height, auto)");
  });
});
