import { afterEach, describe, expect, it } from "vitest";
import "../mc-theme-tab";
import type { PressDetail } from "../../../../shared/press/press.types";

afterEach(() => document.body.replaceChildren());

async function tab(set: (el: HTMLElementTagNameMap["mc-theme-tab"]) => void) {
  const el = document.createElement("mc-theme-tab");
  el.tab = { x: 701, y: 6, width: 38, height: 30 };
  el.area = { x: 698, y: 6, width: 44, height: 32 };
  set(el);
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-theme-tab", () => {
  it("draws the tab inside its press area with the picture where a tap goes", async () => {
    const el = await tab((t) => {
      t.icon = "sun";
      t.name = "Dark mode";
    });
    const inner = el.shadowRoot!.querySelector("mc-icon-button")!;
    expect(inner.getAttribute("icon")).toBe("sun");
    expect(inner.style.left).toBe("3px");
    expect(inner.style.top).toBe("0px");
    expect(inner.style.getPropertyValue("--icon-button-width")).toBe("38px");
    expect(inner.style.getPropertyValue("--icon-button-size")).toBe("30px");
    expect(inner.style.getPropertyValue("--icon-size")).toBe("17px");
    expect(el.getAttribute("aria-label")).toBe("Dark mode");
  });

  it("hangs from the screen's top edge with its top rim off the screen", async () => {
    const el = await tab((t) => {
      t.tab = { x: 170, y: 0, width: 34, height: 20 };
      t.area = { x: 165, y: 0, width: 44, height: 32 };
    });
    const inner = el.shadowRoot!.querySelector("mc-icon-button")!;
    expect(inner.style.top).toBe("-2px");
    expect(inner.style.getPropertyValue("--icon-button-size")).toBe("22px");
  });

  it("draws nothing until it has both boxes", async () => {
    const el = await tab((t) => (t.area = null));
    expect(el.shadowRoot!.querySelector("mc-icon-button")).toBeNull();
  });

  it("raises mc-pressed on click() as the focus route presses it", async () => {
    const el = await tab((t) => (t.action = "theme"));
    const seen: PressDetail[] = [];
    el.addEventListener("mc-pressed", (e) => seen.push((e as CustomEvent<PressDetail>).detail));
    el.click();
    expect(seen).toEqual([{ action: "theme", hold: false }]);
  });
});
