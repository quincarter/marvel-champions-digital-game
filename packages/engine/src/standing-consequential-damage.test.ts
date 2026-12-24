/**
 * `standingConsequentialDamage` (issue #1655): the consequential damage the table shows under an ally's stat before a
 * target is picked, with the rules on it applied. A 0 is shown as a free use, so it is never given for one that may cost.
 */
import { describe, expect, it } from "vitest";
import type { AbilityDefinition } from "./abilities.js";
import { standingConsequentialDamage } from "./basic-power-uses.js";
import type { RuleSpec } from "./abilities.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubAlly } from "./testing/fixtures.js";
import { gameAtFirstTurn, playerCardIntoPlay } from "./testing/wave3.js";

/** What the table shows for an ally with 1 under ATK and nothing under THW, carrying `definition`. */
const shown = (definition: AbilityDefinition, consequentialDamage = { attack: 1, thwart: 0 }) => {
  const ability = stubAbility("ally.ability", definition);
  const ally = {
    ...stubAlly({ id: "helper", cost: 0, atk: 1, thw: 1, hp: 3, abilities: [ability.ref] }),
    consequentialDamage,
  };
  const deps = depsOf(ability);
  const placed = playerCardIntoPlay(gameAtFirstTurn({ cards: [ally], deps, deck: [ally.id] }), ally.id);
  const read = (power: "attack" | "thwart") => standingConsequentialDamage(placed.state, deps, placed.id, power);
  return { attack: read("attack"), thwart: read("thwart") };
};
const constant = (...rules: RuleSpec[]): AbilityDefinition => ({ trigger: { kind: "constant", rules }, effects: [] });
const ONE = { kind: "const", value: 1 } as const;

describe("consequential damage before a target is picked", () => {
  it("is what is printed when nothing changes it", () => {
    expect(shown(constant())).toEqual({ attack: 1, thwart: 0 });
  });

  it("is nothing while a rule prevents it (Mission Planning, Group Assault)", () => {
    const prevent = (from: "any" | "attack" | "thwart") =>
      constant({ kind: "preventAllDamage", target: { self: true }, consequential: { from } });
    expect(shown(prevent("any"))).toEqual({ attack: 0, thwart: 0 });
    expect(shown(prevent("thwart"))).toEqual({ attack: 1, thwart: 0 });
  });

  it("keeps the printed amount where a rule asks about the target (Captain Britain)", () => {
    const rule = constant({
      kind: "reduceDamageTaken",
      target: { self: true },
      amount: 1,
      consequential: {
        from: "attack",
        if: { kind: "refMatches", ref: { kind: "slot", slot: "attack.target" }, query: { categories: ["minion"] } },
      },
    });
    expect(shown(rule).attack).toBe(1);
  });

  it("is unknown, not free, where a forced ability of its own adds to it (Havok); an optional one leaves it free", () => {
    const adds = (forced: boolean): AbilityDefinition => ({
      trigger: { kind: "interrupt", forced, on: { on: "attack", selfIs: "source" } },
      effects: [{ kind: "modifyConsequentialDamage", character: { kind: "self" }, amount: ONE }],
    });
    const free = { attack: 0, thwart: 0 };
    expect(shown(adds(true), free)).toEqual({ attack: null, thwart: 0 });
    expect(shown(adds(false), free)).toEqual(free);
  });
});
