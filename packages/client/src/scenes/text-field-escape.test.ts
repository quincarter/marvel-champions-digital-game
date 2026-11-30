// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import type { ExtraInput } from "./extra-input.js";
import { ActiveCaret } from "../dom/active-caret.js";
import { collectStops } from "../dom/element-stops.js";
import { bindCaretEscape } from "./text-field-escape.js";

// The escape binding is read through what it hands `bindExtraInput`, so a frame (`blocked`) and a press (`intents`) can
// be driven without a Phaser game.
let bound: ExtraInput | null = null;
vi.mock("./extra-input.js", () => ({
  bindExtraInput: (_scene: unknown, input: ExtraInput) => {
    bound = input;
  },
}));
vi.mock("../dom/element-stops.js", async (original) => ({
  ...(await original<typeof import("../dom/element-stops.js")>()),
  collectStops: vi.fn(),
}));

const scene = { time: { delayedCall: (_ms: number, run: () => void) => run() } } as unknown as Phaser.Scene;

interface FakeField extends HTMLElement {
  focused: boolean;
  blurInput: ReturnType<typeof vi.fn>;
}

/** A field as the Lit ones are: a `focused` property, a `blurInput`, and a bubbling composed event when the caret moves. */
function field(event: "mc-search-focus" | "mc-field-focus", key: string, host: HTMLElement): FakeField {
  const element = document.createElement("div") as unknown as FakeField;
  element.dataset.stop = key;
  element.focused = false;
  element.blurInput = vi.fn(() => caretTo(element, event, false));
  host.append(element);
  return element;
}
function caretTo(element: FakeField, event: string, focused: boolean): void {
  element.focused = focused;
  element.dispatchEvent(new CustomEvent(event, { detail: { focused }, bubbles: true, composed: true }));
}

const FIELDS = [
  ["mc-search-focus", "deck-search"],
  ["mc-search-focus", "pool-search"],
  ["mc-field-focus", "paste-field"],
  ["mc-field-focus", "marvelcdb-field"],
] as const;

let page: HTMLElement;
let caret: ActiveCaret;
beforeEach(() => {
  page = document.createElement("section");
  document.body.append(page);
  caret = new ActiveCaret(page);
  bound = null;
  bindCaretEscape(scene, caret);
  vi.mocked(collectStops).mockClear();
});
afterEach(() => {
  caret.dispose();
  document.body.replaceChildren();
});

const frame = (): boolean => bound!.blocked!();

describe("leaving a text field with the pad", () => {
  it("does no stop collection on idle frames or on frames with the caret in a field", () => {
    const search = field("mc-search-focus", "deck-search", page);
    for (let i = 0; i < 120; i += 1) frame();
    caretTo(search, "mc-search-focus", true);
    for (let i = 0; i < 120; i += 1) expect(frame()).toBe(false);
    expect(collectStops).not.toHaveBeenCalled();
  });

  for (const [event, key] of FIELDS) {
    for (const intent of ["cancel", "activate", "pause"] as const) {
      it(`${intent} takes the caret out of ${key}, and only while it has the caret`, () => {
        const element = field(event, key, page);
        expect(frame()).toBe(true);
        caretTo(element, event, true);
        expect(frame()).toBe(false);
        bound!.intents![intent]!();
        expect(element.blurInput).toHaveBeenCalledTimes(1);
        expect(element.focused).toBe(false);
        expect(frame()).toBe(true);
      });
    }
  }

  it("follows the caret from one field to another", () => {
    const first = field("mc-search-focus", "deck-search", page);
    const second = field("mc-field-focus", "paste-field", page);
    caretTo(first, "mc-search-focus", true);
    caretTo(second, "mc-field-focus", true);
    caretTo(first, "mc-search-focus", false);
    expect(caret.field).toBe(second);
    bound!.intents!.cancel!();
    expect(second.blurInput).toHaveBeenCalledTimes(1);
    expect(first.blurInput).not.toHaveBeenCalled();
  });

  it("lets go of a field a redraw removed while it had the caret, so nothing is left blocked", () => {
    const element = field("mc-search-focus", "pool-search", page);
    caretTo(element, "mc-search-focus", true);
    expect(caret.active).toBe(true);
    element.remove();
    expect(caret.active).toBe(false);
    expect(frame()).toBe(true);
    // The route is no longer held for it: nothing waits on a blur that will not come.
    expect(caret.field).toBeNull();
  });

  it("heals a missed blur from the field itself, and forgets the field when released or disposed", () => {
    const element = field("mc-field-focus", "marvelcdb-field", page);
    caretTo(element, "mc-field-focus", true);
    element.focused = false;
    expect(caret.active).toBe(false);
    caretTo(element, "mc-field-focus", true);
    caret.release();
    expect(caret.active).toBe(false);
    caretTo(element, "mc-field-focus", true);
    caret.dispose();
    expect(caret.active).toBe(false);
    caretTo(element, "mc-field-focus", true);
    expect(caret.active).toBe(false);
  });

  it("is held back while something above the screen covers it", () => {
    const covered = vi.fn(() => true);
    bindCaretEscape(scene, caret, covered);
    const element = field("mc-search-focus", "deck-search", page);
    caretTo(element, "mc-search-focus", true);
    expect(bound!.blocked!()).toBe(true);
  });
});
