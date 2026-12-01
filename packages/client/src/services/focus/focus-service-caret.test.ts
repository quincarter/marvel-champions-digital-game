// @vitest-environment happy-dom
import { LitElement, html } from "lit";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FocusRingView } from "./focus-ring.js";
import { FocusService, type FocusHandlers } from "./focus-service.js";
import { FOCUS_SERVICE_EVENT, FocusStopsController, type FocusServiceRequest } from "./focus-stops.js";

vi.mock("../../scenes/board/input.js", () => ({ currentKeyboardHand: () => "right" }));

/** A routed page as the routes are: its stops through the controller, a text field among its parts. */
class CaretPage extends LitElement {
  handlers: FocusHandlers = {};
  readonly stops = new FocusStopsController(this, () => ({
    stops: [...this.querySelectorAll<HTMLElement>("button")].map((el) => ({ id: el.id, element: el })),
    handlers: this.handlers,
  }));
  protected override createRenderRoot(): HTMLElement {
    return this;
  }
  protected override render() {
    return html`<button id="one"></button><input id="search" />`;
  }
  get field(): HTMLInputElement {
    return this.querySelector("input")!;
  }
}
if (!customElements.get("mc-test-caret-page")) customElements.define("mc-test-caret-page", CaretPage);

let s: FocusService;
beforeEach(() => {
  vi.useFakeTimers();
  s = new FocusService(new FocusRingView());
});
afterEach(() => {
  s.destroy();
  vi.useRealTimers();
  document.body.replaceChildren();
});

async function mount(handlers: FocusHandlers = {}): Promise<CaretPage> {
  const shell = document.createElement("div");
  shell.addEventListener(FOCUS_SERVICE_EVENT, (event) => void ((event as FocusServiceRequest).service = s));
  const page = new CaretPage();
  page.handlers = handlers;
  shell.append(page);
  document.body.append(shell);
  await page.updateComplete;
  return page;
}

/** A field on a Phaser-hosted screen (its DOM region or dialog), outside every routed page. */
function phaserField(): HTMLInputElement {
  const region = document.createElement("div");
  const input = document.createElement("input");
  region.append(input);
  document.body.append(region);
  return input;
}

describe("the caret, with the page focus service", () => {
  it("leaves Escape, A and Start to a field when no page is registered at all", () => {
    const field = phaserField();
    field.focus();
    for (const intent of ["cancel", "activate", "pause"] as const) expect(s.intent(intent)).toBe(false);
    vi.runAllTimers();
    expect(document.activeElement).toBe(field);
  });

  it("leaves a Phaser-hosted screen's field its keys while a page is registered", async () => {
    const back = vi.fn();
    await mount({ onCancel: back });
    const field = phaserField();
    field.focus();
    for (const intent of ["cancel", "activate", "pause"] as const) expect(s.intent(intent)).toBe(false);
    vi.runAllTimers();
    expect(document.activeElement).toBe(field);
    expect(back).not.toHaveBeenCalled();
  });

  it("takes the caret out of the page's own field on Escape, and that press is no one else's", async () => {
    const back = vi.fn();
    const page = await mount({ onCancel: back });
    page.field.focus();
    expect(s.intent("cancel")).toBe(true);
    vi.runAllTimers();
    expect(document.activeElement).not.toBe(page.field);
    expect(back).not.toHaveBeenCalled();
  });

  it("does not blur whatever has focus by the time the timer runs", async () => {
    const page = await mount({ onCancel: () => undefined });
    page.field.focus();
    expect(s.intent("activate")).toBe(true);
    const other = phaserField();
    other.focus();
    vi.runAllTimers();
    expect(document.activeElement).toBe(other);
  });
});

describe("LT / RT", () => {
  it("reach the page's onTrigger when nothing else owns the input", async () => {
    const onTrigger = vi.fn();
    await mount({ onTrigger });
    expect(s.trigger("lt")).toBe(true);
    expect(onTrigger).toHaveBeenCalledWith("lt");
  });

  it("do nothing while a field has the caret, the page's or another's", async () => {
    const onTrigger = vi.fn();
    const page = await mount({ onTrigger });
    page.field.focus();
    expect(s.trigger("rt")).toBe(false);
    phaserField().focus();
    expect(s.trigger("lt")).toBe(false);
    expect(onTrigger).not.toHaveBeenCalled();
  });

  it("do nothing while a modal owns the input or a pop-up holds the pad, read at the press", async () => {
    const onTrigger = vi.fn();
    let blocked = false;
    let padHeld = false;
    await mount({ onTrigger, blocked: () => blocked, padHeld: () => padHeld });
    blocked = true;
    expect(s.trigger("lt")).toBe(false);
    blocked = false;
    padHeld = true;
    expect(s.trigger("rt")).toBe(false);
    expect(onTrigger).not.toHaveBeenCalled();
  });
});
