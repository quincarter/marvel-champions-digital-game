import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { html, render } from "lit";
import "../../../components/controls/mc-check-row/mc-check-row.js";
import "../../../components/controls/mc-chip/mc-chip.js";
import "../../../components/controls/mc-segment-cell/mc-segment-cell.js";
import "../../../components/controls/mc-switch-row/mc-switch-row.js";
import "../../../components/mc-button/mc-button.js";
import "../../../components/mc-hint-button/mc-hint-button.js";
import { HOLD_MS } from "../../tap.js";
import { tapped } from "../../tapped.js";
import { tap } from "../../test-tap.js";
import type { McPress } from "../McPress.js";

/**
 * The one activation contract, exercised with real dispatched events (not only the JS methods) across every pressable
 * primitive: a pointer tap, a click with no pointer behind it (the focus route's `click()`, assistive technology),
 * Enter / Space, a hold, the disabled state, nesting, and teardown / reconnect.
 */

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

interface Subject {
  readonly name: string;
  /** Builds a connected, enabled control that raises something once pressed. */
  readonly make: () => Promise<HTMLElement>;
  /** The event it raises. */
  readonly event: string;
  readonly press: boolean;
  /** Whether the host itself answers Enter / Space (a native inner `<button>` answers its own keys instead). */
  readonly keys: boolean;
}

async function mount<T extends HTMLElement>(tag: string, set: (el: T) => void): Promise<T> {
  const el = document.createElement(tag) as T;
  set(el);
  document.body.append(el);
  await (el as unknown as { updateComplete: Promise<unknown> }).updateComplete;
  return el;
}

const pressSubject = (tag: string, extra: (el: McPress) => void = () => undefined): Subject => ({
  name: tag,
  event: "mc-pressed",
  press: true,
  keys: true,
  make: () =>
    mount<McPress>(tag, (el) => {
      el.action = "go";
      extra(el);
    }),
});

const subjects: Subject[] = [
  pressSubject("mc-check-row"),
  pressSubject("mc-chip"),
  pressSubject("mc-segment-cell"),
  pressSubject("mc-switch-row"),
  { name: "mc-button", event: "mc-press", press: true, keys: false, make: () => mount("mc-button", () => undefined) },
  {
    name: "mc-hint-button",
    event: "mc-press",
    press: true,
    keys: false,
    make: () => mount("mc-hint-button", () => undefined),
  },
];

function count(el: HTMLElement, event: string): () => number {
  let n = 0;
  el.addEventListener(event, () => n++);
  return () => n;
}

const clickEvent = (detail = 0): MouseEvent => new MouseEvent("click", { bubbles: true, composed: true, detail });
const keyEvent = (key: string, init: KeyboardEventInit = {}): KeyboardEvent =>
  new KeyboardEvent("keydown", { key, bubbles: true, composed: true, cancelable: true, ...init });

describe.each(subjects)("activation contract: $name", (subject) => {
  it("presses once on a pointer tap, and not again on the click that tap generates", async () => {
    const el = await subject.make();
    const n = count(el, subject.event);
    tap(el);
    el.dispatchEvent(clickEvent(1));
    expect(n()).toBe(1);
  });

  it("presses on a click dispatched with no pointer behind it, and on element.click()", async () => {
    const el = await subject.make();
    const n = count(el, subject.event);
    el.dispatchEvent(clickEvent());
    el.click();
    expect(n()).toBe(2);
  });

  it("presses on a synthesized click dispatched on its inner control, as an assistive technology does", async () => {
    const el = await subject.make();
    const n = count(el, subject.event);
    const inner = el.shadowRoot!.querySelector("button, .row, .box, .cell, mc-button");
    expect(inner).not.toBeNull();
    inner!.dispatchEvent(clickEvent());
    expect(n()).toBe(1);
  });

  it("answers Enter and Space on the host itself once each, and keeps Ctrl+Enter and a held key for nobody", async () => {
    const el = await subject.make();
    const n = count(el, subject.event);
    const seenByWindow = vi.fn();
    window.addEventListener("keydown", seenByWindow);
    el.dispatchEvent(keyEvent("Enter"));
    el.dispatchEvent(keyEvent(" "));
    el.dispatchEvent(keyEvent("Enter", { ctrlKey: true }));
    el.dispatchEvent(keyEvent("Enter", { repeat: true }));
    el.dispatchEvent(keyEvent("a"));
    window.removeEventListener("keydown", seenByWindow);
    if (subject.keys) {
      expect(n()).toBe(2);
      // The screen's focus route listens on the window: a key the control took is not also the route's.
      expect(seenByWindow).toHaveBeenCalledTimes(3);
    } else {
      expect(n()).toBe(0);
    }
  });

  it("does nothing on any path once it is disabled, and again when it is re-enabled", async () => {
    const el = (await subject.make()) as HTMLElement & { disabled: boolean; updateComplete: Promise<unknown> };
    el.disabled = true;
    await el.updateComplete;
    const n = count(el, subject.event);
    tap(el);
    el.click();
    el.dispatchEvent(clickEvent());
    el.dispatchEvent(keyEvent("Enter"));
    expect(n()).toBe(0);
    el.disabled = false;
    await el.updateComplete;
    el.click();
    expect(n()).toBe(1);
  });

  it("stops listening when removed, and presses once (not twice) after it is attached again", async () => {
    const el = await subject.make();
    const n = count(el, subject.event);
    el.remove();
    tap(el);
    el.dispatchEvent(clickEvent());
    expect(n()).toBe(0);
    document.body.append(el);
    await (el as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    tap(el);
    el.dispatchEvent(clickEvent());
    expect(n()).toBe(2);
    el.remove();
    document.body.append(el);
    document.body.append(el);
    el.dispatchEvent(clickEvent());
    expect(n()).toBe(3);
  });
});

describe("hold and Inspect", () => {
  beforeEach(() => vi.useFakeTimers());

  const press = async (set: (el: McPress) => void = () => undefined): Promise<McPress> =>
    mount<McPress>("mc-chip", (el) => {
      el.action = "tap";
      el.holdAction = "look";
      set(el);
    });

  const seen = (el: McPress): string[] => {
    const out: string[] = [];
    el.addEventListener("mc-pressed", (e) => out.push(`${e.detail.hold ? "hold" : "tap"}:${String(e.detail.action)}`));
    return out;
  };

  const hold = (el: Element): void => {
    const init = { bubbles: true, composed: true, clientX: 5, clientY: 5, pointerId: 1, button: 0 };
    el.dispatchEvent(new PointerEvent("pointerdown", init));
    vi.advanceTimersByTime(HOLD_MS + 1);
    el.dispatchEvent(new PointerEvent("pointerup", init));
  };

  it("raises the hold action for a hold and a right-click, and the release that ends a hold is not a tap", async () => {
    const el = await press();
    const out = seen(el);
    hold(el);
    el.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, composed: true }));
    expect(out).toEqual(["hold:look", "hold:look"]);
  });

  it("refuses a hold, a right-click and inspect() while disabled", async () => {
    const el = await press((e) => (e.disabled = true));
    const out = seen(el);
    hold(el);
    el.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, composed: true }));
    el.inspect();
    expect(out).toEqual([]);
  });

  it("lets a disabled control that is inspect-when-disabled be looked at, and still not pressed", async () => {
    const el = await press((e) => {
      e.disabled = true;
      e.inspectWhenDisabled = true;
    });
    const out = seen(el);
    hold(el);
    el.inspect();
    tap(el);
    el.click();
    expect(out).toEqual(["hold:look", "hold:look"]);
  });

  it("stops timing a hold when it is disconnected mid-press", async () => {
    const el = await press();
    const out = seen(el);
    el.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        composed: true,
        clientX: 5,
        clientY: 5,
        pointerId: 1,
        button: 0,
      }),
    );
    el.remove();
    vi.advanceTimersByTime(HOLD_MS + 1);
    expect(out).toEqual([]);
  });

  it("times a hold only while it has a hold action", async () => {
    const el = await press((e) => (e.holdAction = null));
    const out = seen(el);
    // No hold action: a long press is just a tap, and nothing is timed.
    hold(el);
    expect(out).toEqual(["tap:tap"]);
    el.holdAction = "look";
    await el.updateComplete;
    hold(el);
    expect(out).toEqual(["tap:tap", "hold:look"]);
  });
});

describe("accessible state", () => {
  it("is a checkbox that says checked, and says locked is checked and disabled", async () => {
    const row = await mount<HTMLElementTagNameMap["mc-check-row"]>("mc-check-row", () => undefined);
    expect(row.getAttribute("role")).toBe("checkbox");
    expect(row.getAttribute("aria-checked")).toBe("false");
    row.checked = true;
    await row.updateComplete;
    expect(row.getAttribute("aria-checked")).toBe("true");
    row.checked = false;
    row.locked = true;
    await row.updateComplete;
    expect(row.getAttribute("aria-checked")).toBe("true");
    expect(row.getAttribute("aria-disabled")).toBe("true");
  });

  it("is a switch that says on, unavailable and read-only", async () => {
    const row = await mount<HTMLElementTagNameMap["mc-switch-row"]>("mc-switch-row", () => undefined);
    expect(row.getAttribute("role")).toBe("switch");
    expect(row.getAttribute("aria-checked")).toBe("false");
    row.on = true;
    row.readonly = true;
    row.unavailable = true;
    await row.updateComplete;
    expect(row.getAttribute("aria-checked")).toBe("true");
    expect(row.getAttribute("aria-readonly")).toBe("true");
    expect(row.getAttribute("aria-disabled")).toBe("true");
  });

  it("gives chips and segment cells one pressed state from one primitive, and a link chip none", async () => {
    for (const tag of ["mc-chip", "mc-segment-cell"] as const) {
      const el = await mount<HTMLElementTagNameMap["mc-chip"]>(tag, () => undefined);
      expect(el.getAttribute("role")).toBe("button");
      expect(el.getAttribute("aria-pressed")).toBe("false");
      el.selected = true;
      await el.updateComplete;
      expect(el.getAttribute("aria-pressed")).toBe("true");
      el.disabled = true;
      await el.updateComplete;
      expect(el.getAttribute("aria-disabled")).toBe("true");
    }
    const link = await mount<HTMLElementTagNameMap["mc-chip"]>("mc-chip", (c) => (c.link = true));
    expect(link.hasAttribute("aria-pressed")).toBe(false);
  });

  it("keeps an aria state the owner set by hand, and removes only what it wrote itself", async () => {
    const chip = await mount<HTMLElementTagNameMap["mc-chip"]>("mc-chip", (c) =>
      c.setAttribute("aria-pressed", "true"),
    );
    expect(chip.getAttribute("aria-pressed")).toBe("true");
    chip.selected = false;
    chip.requestUpdate();
    await chip.updateComplete;
    expect(chip.getAttribute("aria-pressed")).toBe("true");
    // What it wrote itself follows the state and goes when the state does.
    const mine = await mount<HTMLElementTagNameMap["mc-chip"]>("mc-chip", () => undefined);
    expect(mine.getAttribute("aria-pressed")).toBe("false");
    mine.selected = true;
    await mine.updateComplete;
    expect(mine.getAttribute("aria-pressed")).toBe("true");
    mine.link = true;
    await mine.updateComplete;
    expect(mine.hasAttribute("aria-pressed")).toBe(false);
    // An attribute the owner set on a control whose semantics do not name it stays.
    const row = await mount<HTMLElementTagNameMap["mc-check-row"]>("mc-check-row", (r) =>
      r.setAttribute("aria-pressed", "mixed"),
    );
    expect(row.getAttribute("aria-pressed")).toBe("mixed");
  });

  it("keeps a role the owner set by hand", async () => {
    const row = await mount<HTMLElementTagNameMap["mc-check-row"]>("mc-check-row", (r) =>
      r.setAttribute("role", "menuitemcheckbox"),
    );
    expect(row.getAttribute("role")).toBe("menuitemcheckbox");
    expect(row.getAttribute("aria-checked")).toBe("false");
  });
});

describe("nested actionable parts", () => {
  it("runs only the nearest owner on a pointer tap, a synthesized click and a key", async () => {
    const calls: string[] = [];
    const host = document.createElement("div");
    document.body.append(host);
    render(
      html`<div id="outer" tabindex="-1" ${tapped(() => calls.push("outer"), undefined, { click: true })}>
        <span id="inner" ${tapped(() => calls.push("inner"), undefined, { click: true })}></span>
        <mc-chip id="chip" .action=${"chip"}></mc-chip>
      </div>`,
      host,
    );
    const inner = host.querySelector("#inner")!;
    tap(inner);
    inner.dispatchEvent(clickEvent());
    expect(calls).toEqual(["inner", "inner"]);
    calls.length = 0;
    // A McPress control inside the outer part is its own owner: the outer part does not also run.
    const chip = host.querySelector("mc-chip")!;
    const pressed: unknown[] = [];
    chip.addEventListener("mc-pressed", (e) => pressed.push(e.detail.action));
    tap(chip);
    chip.dispatchEvent(clickEvent());
    chip.dispatchEvent(keyEvent("Enter"));
    expect(calls).toEqual([]);
    expect(pressed).toEqual(["chip", "chip", "chip"]);
    // The outer part still answers a press on itself.
    tap(host.querySelector("#outer")!);
    expect(calls).toEqual(["outer"]);
  });

  it("lets a disabled inner control take the press instead of passing it to its parent", async () => {
    const calls: string[] = [];
    const host = document.createElement("div");
    document.body.append(host);
    render(
      html`<div id="outer" ${tapped(() => calls.push("outer"), undefined, { click: true })}>
        <mc-chip disabled .action=${"chip"}></mc-chip>
      </div>`,
      host,
    );
    const chip = host.querySelector("mc-chip")!;
    tap(chip);
    chip.click();
    expect(calls).toEqual([]);
  });
});

describe("tapped() teardown and reconnect", () => {
  it("releases its listeners when the part is removed and binds afresh when it returns", () => {
    const calls: string[] = [];
    const host = document.createElement("div");
    document.body.append(host);
    const draw = (on: boolean): void => {
      render(
        on ? html`<button ${tapped(() => calls.push("hit"), undefined, { click: true })}></button>` : html``,
        host,
      );
    };
    draw(true);
    const button = host.querySelector("button")!;
    tap(button);
    expect(calls).toEqual(["hit"]);
    draw(false);
    tap(button);
    button.click();
    expect(calls).toEqual(["hit"]);
    draw(true);
    const again = host.querySelector("button")!;
    tap(again);
    again.click();
    expect(calls).toEqual(["hit", "hit", "hit"]);
  });
});
