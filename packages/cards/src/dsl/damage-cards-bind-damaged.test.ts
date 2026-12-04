/**
 * `damageCardsCost(q, n, { bindDamaged })` ("… if a Genius was damaged this way", Twice the Genius, community pack
 * `powerhouse-dh`): the DSL surface and the validator. The engine's behavior is tested in
 * `packages/engine/src/damage-cost-bind-damaged.test.ts`.
 */

import { trait } from "@mc/content";
import { describe, expect, it } from "vitest";
import { action, additionalCostToPlay, damageCardsCost, resource } from "./abilities.js";
import { draw, ifThen } from "./effects.js";
import { validateDefinition } from "./validate.js";
import { chosen, query, refMatches, varOf } from "./values.js";

const yours = query(["identity", "ally"], { controller: "you" });
const genius = refMatches(chosen("hit"), query([], { trait: trait("Genius") }), { anywhere: true });

describe("damageCardsCost bindDamaged", () => {
  it("builds the pick with the bind, and its slot and amount are in the effects' scope", () => {
    const cost = damageCardsCost(yours, 2, { bindDamaged: "hit" });
    expect(cost.damageCards?.bindDamaged).toBe("hit");
    expect(validateDefinition(action({ cost }, ifThen(genius, draw(varOf("hit.amount")))))).toEqual([]);
  });

  it("an empty name, or a name another cost slot uses, is refused", () => {
    expect(validateDefinition(action({ cost: damageCardsCost(yours, 1, { bindDamaged: "" }) }, draw(1)))).toContain(
      "cost damageCards: bindDamaged needs a slot name",
    );
    const clash = validateDefinition(action({ cost: damageCardsCost(yours, 1, { bindDamaged: "damaged" }) }, draw(1)));
    expect(clash.join("\n")).toContain("pick into the same slot");
  });

  it("is refused on a resource ability and on an additional cost to play, where nothing would be bound", () => {
    const cost = damageCardsCost(yours, 1, { bindDamaged: "hit" });
    expect(validateDefinition(resource({ energy: 1 }, { cost }))).toContain(
      "cost damageCards: bindDamaged is not on a resource ability (nothing would be bound)",
    );
    expect(validateDefinition(additionalCostToPlay(cost))).toContain(
      "cost damageCards: bindDamaged is not on an additional cost to play (nothing would be bound)",
    );
    // Without the bind, both are as before.
    expect(validateDefinition(resource({ energy: 1 }, { cost: damageCardsCost(yours, 1) })).join("\n")).not.toContain(
      "bindDamaged",
    );
  });
});
