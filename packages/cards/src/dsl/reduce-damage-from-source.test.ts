/**
 * `reduceDamageTakenFrom` / `reducesDamageTakenFrom` (#1231): `RuleSpec reduceDamageTaken.fromSource`, for "Reduce the
 * damage dealt by each minion engaged with that player by 1" (community pack `ff-campaign-cards-dh`, Enhanced
 * Equipment). The engine side is tested in `@mc/engine`'s `reduce-damage-from-source.test.ts`.
 */

import { describe, expect, it } from "vitest";
import { reduceDamageTakenFrom, reducesDamageTakenFrom } from "./abilities.js";
import { ENGINE_ONLY_DSL_EXAMPLES } from "./engine-only-features.js";
import { validateDefinition } from "./validate.js";

const minion = { categories: ["minion" as const] };

describe("reduceDamageTakenFrom", () => {
  it("builds a reduceDamageTaken rule with fromSource and only the options given", () => {
    expect(reduceDamageTakenFrom({}, 1, minion)).toEqual({
      kind: "reduceDamageTaken",
      target: {},
      amount: 1,
      fromSource: minion,
    });
    expect(reduceDamageTakenFrom({}, 2, minion, { fromAttack: true, onlyAttacker: minion })).toEqual({
      kind: "reduceDamageTaken",
      target: {},
      amount: 2,
      fromSource: minion,
      fromAttack: true,
      onlyAttacker: minion,
    });
    expect(reducesDamageTakenFrom({ self: true }, 1, minion)).toEqual({
      rules: [{ kind: "reduceDamageTaken", target: { self: true }, amount: 1, fromSource: minion }],
    });
  });

  it("the engine-only examples, lasting and constant, pass the validator", () => {
    for (const key of ["engine-only.reduce-damage-from-source", "engine-only.reduces-damage-from-source"]) {
      const example = ENGINE_ONLY_DSL_EXAMPLES[key];
      expect(example).toBeDefined();
      expect(validateDefinition(example!)).toEqual([]);
    }
    expect(ENGINE_ONLY_DSL_EXAMPLES["engine-only.reduce-damage-from-source"]).toMatchObject({
      effects: [
        { kind: "choosePlayer", slot: "player" },
        {
          kind: "applyRuleUntil",
          rule: {
            kind: "reduceDamageTaken",
            fromSource: { categories: ["minion"], engagedWithPlayer: { kind: "slot", slot: "player" } },
          },
        },
      ],
    });
  });
});
