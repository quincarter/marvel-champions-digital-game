import { describe, expect, test } from "vitest";
import type { EngineDeps, GameState, PendingChoice } from "@mc/engine";
import { choiceFocusOrder } from "./choice-focus.js";
import { choiceRowsOf, isPlainChooseOne } from "./choice-option-rows.js";

const option = (optionId: string) => ({ optionId, label: optionId, ref: { kind: "none" as const } });
const confuse = { index: 1, label: "Confuse your identity", why: "Jessica Jones is stalwart and cannot be confused" };

describe("choiceRowsOf (#412)", () => {
  test("with nothing barred, the rows are the engine's options in order", () => {
    expect(choiceRowsOf({ options: [option("0"), option("1")] }, [])).toEqual([
      { kind: "option", optionIndex: 0 },
      { kind: "option", optionIndex: 1 },
    ]);
  });

  test("barred options go after every offered one, each group in the card's order (#1827)", () => {
    const stun = { index: 0, label: "Stun the villain", why: "Rhino is stalwart and cannot be stunned" };
    expect(choiceRowsOf({ options: [option("2"), option("3")] }, [confuse, stun])).toEqual([
      { kind: "option", optionIndex: 0 },
      { kind: "option", optionIndex: 1 },
      { kind: "unavailable", label: stun.label, why: stun.why },
      { kind: "unavailable", label: confuse.label, why: confuse.why },
    ]);
  });

  test("the offered rows are in the order the keyboard and the controller walk them", () => {
    const options = [option("0#1"), option("0#2"), option("2#1")];
    const drawn = choiceRowsOf({ options }, [confuse]).flatMap((row) =>
      row.kind === "option" ? [options[row.optionIndex]!.optionId] : [],
    );
    const walked = choiceFocusOrder(
      options.map(({ optionId }) => optionId),
      false,
    ).flatMap((stop) => (stop.kind === "option" ? [stop.optionId] : []));
    expect(drawn).toEqual(walked);
  });
});

describe("isPlainChooseOne", () => {
  const plain = (
    count: number,
    prompt: Partial<Extract<PendingChoice["prompt"], { kind: "chooseOption" }>> = {},
    more: Partial<PendingChoice> = {},
  ): boolean =>
    isPlainChooseOne(
      { stack: [], instances: {}, players: [] } as unknown as GameState,
      {
        choiceId: "c1",
        playerId: "p1",
        minSelections: 1,
        maxSelections: 1,
        frameId: null,
        options: Array.from({ length: count }, (_, index) => option(String(index))),
        ...more,
        prompt: { kind: "chooseOption", ...prompt },
      } as unknown as PendingChoice,
      { abilities: {}, cards: {} } as unknown as EngineDeps,
    );
  const barred = { unavailable: { options: [{ index: 9, label: "Exhaust an ally" }] } as never };

  test("up to three options, the barred ones counted", () => {
    expect(plain(3)).toBe(true);
    expect(plain(4)).toBe(false);
    expect(plain(2, barred)).toBe(true);
    expect(plain(3, barred)).toBe(false);
  });

  test("one pick that has to be made, by the player, of options in words", () => {
    expect(plain(2, {}, { minSelections: 0 })).toBe(false);
    expect(plain(3, {}, { maxSelections: 2 })).toBe(false);
    expect(plain(2, {}, { onBehalfOf: {} as never })).toBe(false);
    const card = { ...option("0"), ref: { kind: "card", instanceId: "i1" } } as never;
    expect(plain(2, {}, { options: [card, option("1")] })).toBe(false);
  });

  test("a sentence too long for a row takes the sheet", () => {
    const long = { ...option("0"), label: "Discard the highest cost upgrade you control. ".repeat(2) };
    expect(plain(2, {}, { options: [option("1"), { ...long, label: long.label + "." }] })).toBe(false);
  });
});
