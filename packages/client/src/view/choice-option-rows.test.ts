import { describe, expect, test } from "vitest";
import type { EngineDeps, GameState, PendingChoice } from "@mc/engine";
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

  test("a barred option sits at its place on the card, disabled with why", () => {
    expect(choiceRowsOf({ options: [option("0"), option("2")] }, [confuse])).toEqual([
      { kind: "option", optionIndex: 0 },
      { kind: "unavailable", label: confuse.label, why: confuse.why },
      { kind: "option", optionIndex: 1 },
    ]);
  });

  test("repeatable options keep their order around a barred one", () => {
    const rows = choiceRowsOf({ options: [option("0#1"), option("0#2"), option("2#1")] }, [confuse]);
    expect(rows.map((row) => (row.kind === "option" ? row.optionIndex : row.label))).toEqual([0, 1, confuse.label, 2]);
  });

  test("options that are not indexes keep their order, with the barred ones after", () => {
    expect(choiceRowsOf({ options: [option("card:a")] }, [confuse])).toEqual([
      { kind: "option", optionIndex: 0 },
      { kind: "unavailable", label: confuse.label, why: confuse.why },
    ]);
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
