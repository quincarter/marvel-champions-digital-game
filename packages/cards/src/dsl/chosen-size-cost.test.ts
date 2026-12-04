/**
 * #1172: the DSL builders for costs with a chosen or variable size (engine `AbilityCost.chooseX`, `reduceStat`,
 * `discardStatuses`, and value-sized `damageCards` / `dealDamage` amounts), and the validator's checks of them.
 */

import { describe, expect, it } from "vitest";
import {
  action,
  alterEgoInterrupt,
  chooseTargetCost,
  chooseXCost,
  damageCardsCost,
  dealDamageToChosenCost,
  discardStatusesCost,
  on,
  reduceStatCost,
  removeAllCounters,
  removeCounter,
} from "./abilities.js";
import { draw } from "./effects.js";
import { printedXCostClashes, validateDefinition } from "./validate.js";
import { chosen, query, statOf, varOf, YOUR_IDENTITY, yourIdentity } from "./values.js";

const yours = query(["identity", "ally"], { controller: "you" });

describe("chosen and variable cost sizes (#1172)", () => {
  it("chooseXCost: X from min (default 1) to max, bound to a var", () => {
    expect(chooseXCost({ max: 5 })).toEqual({ chooseX: { min: 1, max: 5, bind: "x" } });
    expect(chooseXCost({ min: 0, max: statOf(yourIdentity, "rec") }, "n")).toEqual({
      chooseX: { min: 0, max: statOf(yourIdentity, "rec"), bind: "n" },
    });
  });

  it("damageCardsCost and dealDamageToChosenCost take a value", () => {
    expect(damageCardsCost(yours, varOf("x")).damageCards?.amount).toEqual(varOf("x"));
    expect(damageCardsCost(yours, 2).damageCards?.amount).toBe(2);
    expect(dealDamageToChosenCost(yours, varOf("x")).dealDamage).toEqual({
      target: { kind: "slot", slot: "damaged" },
      amount: varOf("x"),
      choose: { slot: "damaged", query: yours },
    });
  });

  it("reduceStatCost: X up to the stat, the reduction by X", () => {
    expect(reduceStatCost("rec")).toEqual({
      chooseX: { min: 1, max: statOf(yourIdentity, "rec"), bind: "x" },
      reduceStat: { stat: "rec", amount: varOf("x") },
    });
  });

  it("discardStatusesCost: a pick of at least one card you control holding the status", () => {
    expect(discardStatusesCost("tough", yours, { bind: "n" })).toEqual({
      discardStatuses: { slot: "discarded", query: yours, status: "tough", min: 1, bind: "n" },
    });
  });

  it("the validator: reduceStat only on an interrupt or response, X in scope, 'any number' at least one", () => {
    const onRecovery = alterEgoInterrupt(
      on.basicRecovery(YOUR_IDENTITY),
      { cost: reduceStatCost("rec") },
      draw(varOf("x")),
    );
    expect(validateDefinition(onRecovery)).toEqual([]);
    expect(validateDefinition(action({ cost: reduceStatCost("rec") }, draw(varOf("x"))))).toContain(
      "cost reduceStat: only on an interrupt or response (it lasts for the event the ability answers)",
    );
    const zero = discardStatusesCost("tough", yours, { min: 0, bind: "n" });
    expect(validateDefinition(action({ cost: zero }, draw(varOf("n"))))).toEqual(
      expect.arrayContaining([expect.stringContaining("cost discardStatuses")]),
    );
    const damage = action({ cost: [chooseXCost({ max: 3 }), damageCardsCost(yours, varOf("x"))] }, draw(varOf("x")));
    expect(validateDefinition(damage)).toEqual([]);
  });

  it("the validator: a printed X bound must be a finite safe integer", () => {
    const ranged = (max: number) =>
      action({ cost: [chooseXCost({ min: 0, max }), damageCardsCost(yours, varOf("x"))] }, draw(varOf("x")));
    expect(validateDefinition(ranged(1e9))).toEqual([]);
    for (const bad of [Infinity, NaN, 1e300, 2.5]) {
      expect(validateDefinition(ranged(bad))).toContain(
        "cost chooseX: max must be a whole number of at least 0 (a finite safe integer)",
      );
    }
    const constMax = action(
      { cost: [chooseXCost({ max: { kind: "const", value: Infinity } }), damageCardsCost(yours, varOf("x"))] },
      draw(varOf("x")),
    );
    expect(validateDefinition(constMax)).toContain(
      "cost chooseX: max must be a whole number of at least 0 (a finite safe integer)",
    );
    const nanMin = action(
      { cost: [chooseXCost({ min: NaN, max: 3 }), damageCardsCost(yours, varOf("x"))] },
      draw(varOf("x")),
    );
    expect(validateDefinition(nanMin)).toContain("cost chooseX: min must be a whole number of at least 0");
    const constPair = action(
      {
        cost: [
          chooseXCost({ min: { kind: "const", value: 5 }, max: { kind: "const", value: 2 } }),
          damageCardsCost(yours, varOf("x")),
        ],
      },
      draw(varOf("x")),
    );
    expect(validateDefinition(constPair)).toContain("cost chooseX: max must be no smaller than min");
    expect(validateDefinition(action({ cost: chooseXCost({ max: statOf(yourIdentity, "rec") }) }, draw(1)))).toEqual(
      [],
    );
  });
});

describe("chosen counter holders and counters of any type (#1172)", () => {
  const enemies = query(["minion", "villain"], { hasCounter: "flame" });

  it("chooseTargetCost with a count picks several, a plain one stays a single pick", () => {
    expect(chooseTargetCost(enemies, "flamed")).toEqual({ chooseTarget: { slot: "flamed", query: enemies } });
    expect(chooseTargetCost(enemies, "flamed", { bind: "n" })).toEqual({
      chooseTargets: { slot: "flamed", query: enemies, min: 1, bind: "n" },
    });
    expect(chooseTargetCost(enemies, "flamed", { count: 2 }).chooseTargets).toMatchObject({ min: 2, max: 2 });
  });

  it("removeAllCounters over the chosen slot validates; a fixed count off several chosen cards does not", () => {
    const radiate = action(
      {
        cost: {
          ...chooseTargetCost(enemies, "flamed", { bind: "n" }),
          ...removeAllCounters("flame", { from: chosen("flamed"), bind: "x" }),
        },
      },
      draw(varOf("x")),
    );
    expect(validateDefinition(radiate)).toEqual([]);
    const fixed = action(
      { cost: { ...chooseTargetCost(enemies, "flamed"), ...removeCounter("flame", 1, { from: chosen("flamed") }) } },
      draw(1),
    );
    expect(validateDefinition(fixed)).toEqual([]);
    const many = action(
      {
        cost: {
          ...chooseTargetCost(enemies, "flamed", { min: 1 }),
          ...removeCounter("flame", 1, { from: chosen("flamed") }),
        },
      },
      draw(1),
    );
    expect(validateDefinition(many).join(" ")).toContain("a fixed count needs one card");
    const unfiltered = action(
      {
        cost: {
          ...chooseTargetCost(query(["minion", "villain"]), "flamed", { bind: "n" }),
          ...removeAllCounters("flame", { from: chosen("flamed"), bind: "x" }),
        },
      },
      draw(varOf("x")),
    );
    expect(validateDefinition(unfiltered).join(" ")).toContain('hasCounter: "flame"');
  });

  it("removeCounter takes counters of any type", () => {
    expect(removeCounter("any", 1, { from: chosen("tech") }).spendCounters).toEqual({
      counterType: "any",
      amount: 1,
      target: chosen("tech"),
    });
  });
});

describe("a pick sized by the X paid (review of #1172)", () => {
  const radiate = (minX?: number) =>
    action(
      {
        ...(minX === undefined ? {} : { minX }),
        cost: {
          ...chooseTargetCost(query(["minion", "villain"], { hasCounter: "flame" }), "flamed", { count: varOf("x") }),
          ...removeAllCounters("flame", { from: chosen("flamed"), bind: "removed" }),
        },
      },
      draw(varOf("removed")),
    );

  it("needs minX: 1, or the card could never be played (X = 0 chooses no card)", () => {
    expect(validateDefinition(radiate())).toContain(
      'cost chooseTargets: a count read from X (var "x") chooses no card at X = 0; give the ability minX: 1',
    );
    expect(validateDefinition(radiate(1))).toEqual([]);
  });

  it("a chooseX cost binding x on a printed-X card is reported by printedXCostClashes", () => {
    expect(printedXCostClashes(action({ cost: chooseXCost({ max: 5 }) }, draw(varOf("x"))))).toHaveLength(1);
    expect(printedXCostClashes(action({ cost: chooseXCost({ max: 5 }, "n") }, draw(varOf("n"))))).toEqual([]);
  });
});
