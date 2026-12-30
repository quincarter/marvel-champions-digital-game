import type { InstanceId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import type { AttachmentChip } from "./board-model.js";
import { countedCards, countedGoInPlay, shortCount } from "./counted-cards.js";
import type { CardMark } from "./loose-marks.js";

const chip = (id: string, more: Partial<AttachmentChip> = {}): AttachmentChip =>
  ({
    instanceId: id as InstanceId,
    exhausted: false,
    damage: 0,
    damageThreshold: null,
    tuckedCount: 0,
    ...more,
  }) as AttachmentChip;
const counts: CardMark = { kind: "countdown", words: "4 of 5", tone: "danger" };
const marks = new Map<InstanceId, readonly CardMark[]>([["gaze" as InstanceId, [counts]]]);
const idsOf = (chips: readonly AttachmentChip[], named = false): readonly string[] =>
  countedCards(chips, marks, () => named).map((card) => card.chip.instanceId);

describe("countedCards", () => {
  it("is each attached card with a count of its own", () => {
    expect(countedCards([chip("gaze"), chip("kiss")], marks, () => false)).toEqual([
      { chip: chip("gaze"), mark: counts },
    ]);
    expect(idsOf([chip("gaze")].concat(chip("kiss")))).toEqual(["gaze"]);
    expect(countedCards([chip("gaze")], undefined, () => false)).toEqual([]);
  });

  it("leaves in words a card with more to say than its count", () => {
    expect(idsOf([chip("gaze")], true)).toEqual([]);
    const cost = { icons: "ab" } as unknown as NonNullable<AttachmentChip["removalCost"]>;
    for (const more of [
      { damage: 1 },
      { damageThreshold: 5 },
      { tuckedCount: 1 },
      { exhausted: true },
      { removalCost: cost },
    ])
      expect(idsOf([chip("gaze", more)]), JSON.stringify(more)).toEqual([]);
  });
});

it("lie in the play area, save over the name of a hero who is a tall side of the table", () => {
  const playArea = { x: 0, y: 0, width: 400, height: 200 };
  const sides = {} as NonNullable<Parameters<typeof countedGoInPlay>[0]["sides"]>;
  expect(countedGoInPlay({ zones: { playArea } })).toBe(true);
  expect(countedGoInPlay({ zones: { playArea }, sides })).toBe(false);
  expect(countedGoInPlay({ zones: { playArea }, sides, pictureTiles: true })).toBe(true);
  expect(countedGoInPlay({ zones: { playArea }, compactPlayerRow: true })).toBe(false);
  expect(countedGoInPlay({ zones: { playArea: null } })).toBe(false);
});

it("say a short count against the goal, from none, or what is left", () => {
  const counters = [{ name: "charm", count: 4 }] as unknown as AttachmentChip["counters"];
  expect(shortCount(chip("gaze", { counters, counterGoals: { charm: 5 } }))).toBe("4/5");
  expect(shortCount(chip("gaze", { counters: [], counterGoals: { charm: 5 } }))).toBe("0/5");
  expect(shortCount(chip("drained", { counters }))).toBe("4");
});
