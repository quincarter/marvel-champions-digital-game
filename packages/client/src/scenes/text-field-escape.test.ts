import { beforeEach, describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import type { ExtraInput } from "./extra-input.js";
import { bindTextFieldEscape, type CaretField } from "./text-field-escape.js";

// The escape binding is read through what it hands `bindExtraInput`, so a frame (`blocked`) and a press (`intents`) can
// be driven without a Phaser game.
let bound: ExtraInput | null = null;
vi.mock("./extra-input.js", () => ({
  bindExtraInput: (_scene: unknown, input: ExtraInput) => {
    bound = input;
  },
}));

const scene = { time: { delayedCall: (_ms: number, run: () => void) => run() } } as unknown as Phaser.Scene;

function caretField(): CaretField & { focused: boolean; blur: ReturnType<typeof vi.fn> } {
  const field = {
    focused: false,
    blur: vi.fn(() => {
      field.focused = false;
    }),
  };
  return field;
}

let field: ReturnType<typeof caretField>;
let present: boolean;
beforeEach(() => {
  bound = null;
  field = caretField();
  present = true;
  bindTextFieldEscape(scene, () => (present ? field : null));
});

const frame = (): boolean => bound!.blocked!();

describe("leaving a text field with the pad", () => {
  for (const intent of ["cancel", "activate", "pause"] as const) {
    it(`${intent} takes the caret out of the field, and only while it has the caret`, () => {
      expect(frame()).toBe(true);
      field.focused = true;
      expect(frame()).toBe(false);
      bound!.intents![intent]!();
      expect(field.blur).toHaveBeenCalledTimes(1);
      expect(frame()).toBe(true);
    });
  }

  it("lets go when the field is gone, so nothing is left blocked", () => {
    field.focused = true;
    present = false;
    expect(frame()).toBe(true);
    bound!.intents!.cancel!();
    expect(field.blur).not.toHaveBeenCalled();
  });

  it("is held back while something above the screen covers it", () => {
    bindTextFieldEscape(
      scene,
      () => field,
      () => true,
    );
    field.focused = true;
    expect(bound!.blocked!()).toBe(true);
  });
});
