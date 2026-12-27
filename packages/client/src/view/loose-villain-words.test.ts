import { describe, expect, it, vi } from "vitest";
import type { GameState } from "@mc/engine";
import type { DefendOptionView } from "./defend-choice.js";
import { activationWords, defendPickLines } from "./loose-villain-words.js";
import type { ActivationBeat } from "./villain-walkthrough.js";

vi.mock("./names.js", () => ({ cardName: () => "Falcon", shortSeatName: () => "Hulk" }));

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

describe("the sum in boxes", () => {
  const game = { mainScheme: { instanceId: "main" }, instances: {} } as unknown as GameState;
  const sumOf = (activation: object, on = game) =>
    activationWords(
      { enemyInstanceId: "e", boosts: [], defender: null, ...activation } as unknown as ActivationBeat,
      on,
      null,
      {
        counted: null,
        said: "",
      },
    ).sum;
  const attack = (damageDealt: number) =>
    sumOf({
      kind: "attack",
      resolved: { targetInstanceId: "h", baseAtk: 3, boostIcons: 2, defenseReduction: 1, damageDealt },
    });
  const scheme = (schemeInstanceId: string, on = game) =>
    sumOf(
      { kind: "scheme", resolved: { schemeInstanceId, baseSch: 1, boostIcons: 1, threatBonus: 0, threatPlaced: 2 } },
      on,
    );

  it("is left to the words where a card makes the result something else than the sum", () => {
    expect(attack(4)?.boxes.map((box) => box.value)).toEqual(["3", "2", "1", "4"]);
    expect(attack(0)).toBeNull();
    expect(attack(2)).toBeNull();
  });

  it("says which scheme the threat went on when that is not the only main scheme", () => {
    expect(scheme("main")?.note).toBeUndefined();
    expect(scheme("side")?.note).toBe("Threat on Falcon");
    const two = { ...game, extraMainSchemes: [{ instanceId: "other" }] } as unknown as GameState;
    expect(scheme("main", two)?.note).toBe("Threat on Falcon");
  });
});
