// @vitest-environment happy-dom
import "@mc/ui";
import { afterEach, describe, expect, it, vi } from "vitest";
import "../mc-settings-shell.js";
import type { McSettingsShell } from "../McSettingsShell.js";

afterEach(() => document.body.replaceChildren());

async function mount(): Promise<McSettingsShell> {
  const el = document.createElement("mc-settings-shell") as McSettingsShell;
  Object.assign(el, { heading: "Settings", backLabel: "Back", bodyKey: "body" });
  el.innerHTML = `<button slot="end" id="extra">Extra</button><div slot="tabs" id="tabs">tabs</div><p id="content">content</p>`;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const bar = (el: McSettingsShell) => el.shadowRoot!.querySelector("mc-top-bar")!;

describe("mc-settings-shell", () => {
  it("frames the bar, the tabs slot and one scrolling body holding the content", async () => {
    const el = await mount();
    expect(el.shadowRoot!.querySelector("mc-overlay-panel")).not.toBeNull();
    expect(bar(el).getAttribute("heading") ?? (bar(el) as unknown as { heading: string }).heading).toBe("Settings");
    expect(el.scroller).toBe(el.shadowRoot!.querySelector(".body"));
    expect(el.scroller!.getAttribute("data-key")).toBe("body");
    const slotted = (name: string) =>
      el
        .shadowRoot!.querySelector<HTMLSlotElement>(name ? `slot[name="${name}"]` : "slot:not([name])")!
        .assignedNodes({ flatten: true });
    expect(slotted("tabs").map((n) => (n as HTMLElement).id)).toEqual(["tabs"]);
    expect(slotted("").map((n) => (n as HTMLElement).id)).toEqual(["content"]);
  });

  it("raises mc-shell-back for the bar's own press, once, and stops the bar's mc-press", async () => {
    const el = await mount();
    const back = vi.fn();
    const press = vi.fn();
    el.addEventListener("mc-shell-back", back);
    el.addEventListener("mc-press", press);
    bar(el).dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    expect(back).toHaveBeenCalledTimes(1);
    expect(press).not.toHaveBeenCalled();
  });

  it("never takes a control slotted into the bar's end for Back", async () => {
    const el = await mount();
    const back = vi.fn();
    const press = vi.fn();
    el.addEventListener("mc-shell-back", back);
    el.addEventListener("mc-press", press);
    el.querySelector("#extra")!.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    expect(back).not.toHaveBeenCalled();
    // It bubbles on to whoever owns it.
    expect(press).toHaveBeenCalledTimes(1);
  });

  it("in the page look, closes from one worded button at the bar's end, and the bar draws no × of its own", async () => {
    const el = await mount();
    const stops = () => [
      ...bar(el).querySelectorAll('[data-stop="back"]'),
      ...bar(el).shadowRoot!.querySelectorAll("mc-chip, mc-hint-button"),
    ];
    expect(stops().map((stop) => stop.localName)).toEqual(["mc-chip"]);
    el.look = "page";
    el.backLabel = "Close settings";
    await el.updateComplete;
    await bar(el).updateComplete;
    expect(stops().map((stop) => stop.localName)).toEqual(["mc-hint-button"]);
    const close = bar(el).querySelector<HTMLElementTagNameMap["mc-hint-button"]>('[data-stop="back"]')!;
    expect(close.label).toBe("Close settings");
    const back = vi.fn();
    const press = vi.fn();
    el.addEventListener("mc-shell-back", back);
    el.addEventListener("mc-press", press);
    close.click();
    expect(back).toHaveBeenCalledTimes(1);
    expect(press).not.toHaveBeenCalled();
  });

  it("fixed leaves scrolling to the content", async () => {
    const el = await mount();
    el.fixed = true;
    await el.updateComplete;
    expect(el.hasAttribute("fixed")).toBe(true);
  });
});
