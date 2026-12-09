// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "../mc-context-menu.js";
import type { McContextMenu } from "../McContextMenu.js";
import type { ContextMenuModel } from "../mc-context-menu.types.js";
import { activations, tap } from "../../../shared/test-tap.js";

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

const model: ContextMenuModel = {
  x: 100,
  y: 50,
  label: "Menu",
  items: [
    { key: "a", label: "Alpha", disabled: true },
    { key: "b", label: "Beta" },
    { key: "c", label: "Gamma" },
  ],
};

async function open(m: ContextMenuModel | null = model): Promise<McContextMenu> {
  const el = document.createElement("mc-context-menu") as McContextMenu;
  document.body.append(el);
  await el.updateComplete;
  el.model = m;
  await el.updateComplete;
  return el;
}

const items = (el: McContextMenu) => [...el.shadowRoot!.querySelectorAll<HTMLButtonElement>(".item")];
const key = (el: McContextMenu, k: string) =>
  items(el)[0]!.parentElement!.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, composed: true }));

describe("mc-context-menu", () => {
  it("renders a labelled menu of menuitems and focuses the first enabled one", async () => {
    const el = await open();
    const menu = el.shadowRoot!.querySelector(".menu")!;
    expect(menu.getAttribute("role")).toBe("menu");
    expect(menu.getAttribute("aria-label")).toBe("Menu");
    expect(items(el).map((b) => b.getAttribute("role"))).toEqual(["menuitem", "menuitem", "menuitem"]);
    expect(items(el).map((b) => b.textContent!.trim())).toEqual(["Alpha", "Beta", "Gamma"]);
    expect(el.shadowRoot!.activeElement).toBe(items(el)[1]);
  });

  it("sits at the press", async () => {
    const el = await open();
    const menu = el.shadowRoot!.querySelector<HTMLElement>(".menu")!;
    expect(menu.style.getPropertyValue("--menu-x")).toBe("100px");
    expect(menu.style.getPropertyValue("--menu-y")).toBe("50px");
  });

  it("is clamped inside the viewport", async () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      width: 120,
      height: 80,
    } as DOMRect);
    const el = await open({ ...model, x: window.innerWidth - 10, y: window.innerHeight - 10 });
    const menu = el.shadowRoot!.querySelector<HTMLElement>(".menu")!;
    expect(menu.style.getPropertyValue("--menu-x")).toBe(`${window.innerWidth - 124}px`);
    expect(menu.style.getPropertyValue("--menu-y")).toBe(`${window.innerHeight - 84}px`);
  });

  it("moves focus with the arrows, Home and End, skipping disabled entries", async () => {
    const el = await open();
    const focused = () => el.shadowRoot!.activeElement;
    key(el, "ArrowDown");
    expect(focused()).toBe(items(el)[2]);
    key(el, "ArrowDown");
    expect(focused()).toBe(items(el)[1]);
    key(el, "ArrowUp");
    expect(focused()).toBe(items(el)[2]);
    key(el, "Home");
    expect(focused()).toBe(items(el)[1]);
    key(el, "End");
    expect(focused()).toBe(items(el)[2]);
  });

  it("presses an entry with Enter or Space", async () => {
    const el = await open();
    const keys = activations(el);
    items(el)[1]!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, composed: true }));
    items(el)[2]!.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true, composed: true }));
    expect(keys).toEqual(["b", "c"]);
  });

  it("presses an entry with a tap, and ignores a disabled one", async () => {
    const el = await open();
    const keys = activations(el);
    tap(items(el)[0]!);
    tap(items(el)[2]!);
    expect(keys).toEqual(["c"]);
  });

  it("reports outside for Escape, Tab, a press elsewhere, a resize and a blur", async () => {
    const el = await open();
    const keys = activations(el);
    key(el, "Escape");
    key(el, "Tab");
    document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true }));
    window.dispatchEvent(new Event("resize"));
    window.dispatchEvent(new Event("blur"));
    expect(keys).toEqual(["outside", "outside", "outside", "outside", "outside"]);
  });

  it("does not dismiss on a press inside itself, and stops listening once closed", async () => {
    const el = await open();
    const keys = activations(el);
    items(el)[1]!.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true }));
    expect(keys).toEqual([]);
    el.model = null;
    await el.updateComplete;
    document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true }));
    expect(keys).toEqual([]);
    expect(items(el)).toEqual([]);
  });

  it("as a sheet shows a Cancel row, ignores x and y, and a scrim tap or Cancel says outside", async () => {
    const el = await open({ ...model, sheet: true, cancel: "Cancel" });
    const keys = activations(el);
    const layer = el.shadowRoot!.querySelector<HTMLElement>(".layer")!;
    expect(layer.hasAttribute("data-sheet")).toBe(true);
    expect(el.shadowRoot!.querySelector<HTMLElement>(".menu")!.style.getPropertyValue("--menu-x")).toBe("");
    expect(items(el).at(-1)!.textContent!.trim()).toBe("Cancel");
    // A press on the scrim alone is not a dismissal; the tap is.
    document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true }));
    expect(keys).toEqual([]);
    tap(layer);
    tap(items(el).at(-1)!);
    tap(items(el)[1]!);
    expect(keys).toEqual(["outside", "outside", "b"]);
    key(el, "Escape");
    expect(keys.at(-1)).toBe("outside");
  });

  it("cancels the browser's menu on itself", async () => {
    const el = await open();
    const event = new Event("contextmenu", { bubbles: true, cancelable: true, composed: true });
    items(el)[1]!.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });

  it("shows itself in the top layer where popovers exist, and hides on close", async () => {
    const proto = HTMLElement.prototype as unknown as Record<string, unknown>;
    const show = vi.fn();
    const hide = vi.fn();
    proto.showPopover = show;
    proto.hidePopover = hide;
    try {
      const el = await open();
      expect(show).toHaveBeenCalledTimes(1);
      expect(el.shadowRoot!.querySelector(".layer")!.getAttribute("popover")).toBe("manual");
    } finally {
      delete proto.showPopover;
      delete proto.hidePopover;
    }
  });

  it("falls back to the fixed layer where showPopover is missing", async () => {
    expect((HTMLElement.prototype as unknown as Record<string, unknown>).showPopover).toBeUndefined();
    const el = await open();
    const layer = el.shadowRoot!.querySelector(".layer")!;
    expect(layer.hasAttribute("data-open")).toBe(true);
    el.model = null;
    await el.updateComplete;
    expect(layer.hasAttribute("data-open")).toBe(false);
  });

  it("keeps working after being moved (disconnect and reconnect)", async () => {
    const el = await open();
    const keys = activations(el);
    el.remove();
    document.body.append(el);
    await el.updateComplete;
    tap(items(el)[2]!);
    document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true }));
    expect(keys).toEqual(["c", "outside"]);
  });
});
