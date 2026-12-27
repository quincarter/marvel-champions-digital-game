import { describe, expect, it, vi } from "vitest";
import type { GameState } from "@mc/engine";
import type { DefendOptionView } from "./defend-choice.js";
import { defendPickLines } from "./loose-villain-words.js";

vi.mock("./names.js", () => ({ cardName: () => "Falcon" }));

describe("what a picked defender comes to", () => {
  const gameWith = (exhausted: boolean) => ({ instances: { v: { exhausted } } }) as unknown as GameState;
  const option = (exhausts: readonly string[]): DefendOptionView =>
    ({
      defenderInstanceId: "v",
      exhausts,
      damageRange: null,
      hpNow: null,
      hpAfterRange: null,
      damageTo: null,
      baseAtk: 2,
      defenseReduction: 0,
      consequences: [],
      reminders: [],
      tag: null,
    }) as unknown as DefendOptionView;

  it("says what the defend exhausts, and tells one who stays ready from one exhausted before", () => {
    expect(defendPickLines(option(["v"]), gameWith(false), 0)).toContain("Exhausts Falcon");
    expect(defendPickLines(option([]), gameWith(false), 0)).toContain("Falcon stays ready");
    expect(defendPickLines(option([]), gameWith(true), 0)).toContain("Falcon is already exhausted");
  });
});
