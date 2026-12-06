import { giveStatusCost, giveStatusesCost, yourIdentity } from "@mc/cards";
import { tinyPack } from "./fixtures/load.js";
import { validatePack, type PackInput } from "./validate.js";

// A status card given as a cost is supported only where what it pays for honours an unpaid cost (#1235).
const give: unknown = giveStatusCost(yourIdentity, "confused");
const giveMany: unknown = giveStatusesCost(yourIdentity, ["tough", "stunned"]);
const ID = "x.tiny-pack.02.test-rally-action";
const refused = /a status card given as a cost is not supported .* \(#1235\).*action, interrupt or response ability/;

/** The tiny pack with its event's ability replaced, and its card given another type when asked. */
async function issuesWith(definition: unknown, cardType?: string): Promise<string> {
  const pack = await tinyPack();
  const cards = structuredClone(pack.cards) as any[];
  if (cardType) cards[1].type = cardType;
  const input = { ...pack, cards, abilities: { ...pack.abilities, [ID]: definition } } as unknown as PackInput;
  return validatePack(input)
    .map((issue) => `${issue.path}: ${issue.message}`)
    .join("\n");
}

describe("a status card given as a cost (#1235)", () => {
  it("is allowed on an action, interrupt or response ability and an event's additional cost to play", async () => {
    for (const cost of [give, giveMany]) {
      for (const kind of ["action", "interrupt", "response"])
        expect(await issuesWith({ trigger: { kind }, cost, effects: [] })).not.toMatch(/#1235/);
      const additional = { trigger: { kind: "constant", additionalCostToPlay: {} }, cost, effects: [] };
      expect(await issuesWith(additional)).not.toMatch(/#1235/);
    }
  });

  it("is allowed as the additional cost to play of an ally, support or upgrade: unpaid, the card is discarded", async () => {
    for (const type of ["ally", "support", "upgrade"]) {
      for (const cost of [give, giveMany, { either: [{ exhaustSelf: true }, give] }, { conditional: { else: give } }]) {
        const additional = { trigger: { kind: "constant", additionalCostToPlay: {} }, cost, effects: [] };
        expect(await issuesWith(additional, type)).not.toMatch(/#1235/);
      }
    }
  });

  it("is allowed in a form-change cost, an additional attack cost and a basic power's additional cost", async () => {
    // Unpaid, the change, the attack on that enemy or the power is not made.
    for (const cost of [give, giveMany]) {
      const shapes: Record<string, unknown> = {
        "form-change cost": {
          trigger: { kind: "constant", rules: [{ kind: "formChangeCost", player: "you", cost }] },
          effects: [],
        },
        "additional attack cost": {
          trigger: { kind: "constant", rules: [{ kind: "additionalAttackCost", target: {}, cost }] },
          effects: [],
        },
        "basic power cost": {
          trigger: { kind: "constant", basicPowerCosts: [{ power: "attack", cost }] },
          effects: [],
        },
      };
      for (const [name, definition] of Object.entries(shapes))
        expect(await issuesWith(definition), name).not.toMatch(/#1235/);
    }
  });

  it("is refused on a resource ability", async () => {
    for (const cost of [give, giveMany])
      expect(await issuesWith({ trigger: { kind: "resource" }, cost, effects: [] })).toMatch(refused);
  });

  it("is allowed on a play cost reduction: unpaid, the card is not played; several are checked for room together", async () => {
    for (const cost of [give, giveMany]) {
      const reduction = { trigger: { kind: "interrupt" }, cost, playCostReduction: { amount: 1 }, effects: [] };
      expect(await issuesWith(reduction)).not.toMatch(/#1235/);
    }
  });

  it("refuses each player's discard from hand on the same frameless paths, not on an action or an additional cost to play", async () => {
    const each: unknown = { eachPlayer: { discardFromHand: 2, heroesOnly: true } };
    const refusedEach = /each player's discard from hand as a cost is not supported .* \(#1235\)/;
    const shapes: Record<string, unknown> = {
      "play cost reduction": {
        trigger: { kind: "interrupt" },
        cost: each,
        playCostReduction: { amount: 1 },
        effects: [],
      },
      "form-change cost": {
        trigger: { kind: "constant", rules: [{ kind: "formChangeCost", player: "you", cost: each }] },
        effects: [],
      },
      "additional attack cost": {
        trigger: { kind: "constant", rules: [{ kind: "additionalAttackCost", target: {}, cost: each }] },
        effects: [],
      },
      "basic power cost": {
        trigger: { kind: "constant", basicPowerCosts: [{ power: "thwart", cost: { either: [each] } }] },
        effects: [],
      },
    };
    for (const [name, definition] of Object.entries(shapes)) {
      expect(await issuesWith(definition), name).toMatch(refusedEach);
    }
    expect(await issuesWith({ trigger: { kind: "action" }, cost: each, effects: [] })).not.toMatch(/#1235/);
    const additional = { trigger: { kind: "constant", additionalCostToPlay: {} }, cost: each, effects: [] };
    expect(await issuesWith(additional, "event")).not.toMatch(/#1235/);
  });

  it("allows each player's discard from hand as the additional cost to play of an ally, support or upgrade", async () => {
    const each: unknown = { eachPlayer: { discardFromHand: 1 } };
    const heroes: unknown = { eachPlayer: { heroesOnly: true, discardFromHand: 1 } };
    const refusedEach = /each player's discard from hand as a cost is not supported .* \(#1235\)/;
    for (const type of ["ally", "support", "upgrade"]) {
      for (const cost of [each, heroes, { either: [{ exhaustSelf: true }, each] }, { conditional: { else: each } }]) {
        const additional = { trigger: { kind: "constant", additionalCostToPlay: {} }, cost, effects: [] };
        expect(await issuesWith(additional, type)).not.toMatch(refusedEach);
      }
    }
  });

  it("refuses each player's discard from hand combined with a discard at random, and allows either alone", async () => {
    const refusedBoth = /each player's discard from hand combined with a discard at random .* \(#1235\)/;
    const each = { eachPlayer: { discardFromHand: 1 } };
    for (const random of [
      { discardRandomFromHand: 1 },
      { discardRandomFromHand: 1, discardRandomFromHandFilter: {} },
    ]) {
      const cost = { ...each, ...random };
      expect(await issuesWith({ trigger: { kind: "action" }, cost, effects: [] })).toMatch(refusedBoth);
      const either = { trigger: { kind: "action" }, cost: { either: [cost] }, effects: [] };
      expect(await issuesWith(either)).toMatch(refusedBoth);
    }
    // One part in the parent and the other in a branch can be paid together; separate branches cannot.
    const random = { discardRandomFromHand: 1 };
    for (const cost of [
      { ...each, either: [{ exhaustSelf: true }, random] },
      { ...random, either: [{ exhaustSelf: true }, each] },
      { ...random, conditional: { then: each } },
      // The engine resolves the conditional first, then merges one either branch.
      { either: [{ exhaustSelf: true }, random], conditional: { condition: {}, then: each, else: {} } },
    ])
      expect(await issuesWith({ trigger: { kind: "action" }, cost, effects: [] })).toMatch(refusedBoth);
    for (const cost of [{ either: [each, random] }, { conditional: { then: each, else: random } }])
      expect(await issuesWith({ trigger: { kind: "action" }, cost, effects: [] })).not.toMatch(/#1235/);
    expect(await issuesWith({ trigger: { kind: "action" }, cost: each, effects: [] })).not.toMatch(/#1235/);
    const alone = { trigger: { kind: "action" }, cost: { discardRandomFromHand: 1 }, effects: [] };
    expect(await issuesWith(alone)).not.toMatch(/#1235/);
  });

  it("leaves a cost with no status card to the other checks", async () => {
    const definition = { trigger: { kind: "resource" }, cost: { exhaustSelf: true }, effects: [] };
    expect(await issuesWith(definition, "ally")).not.toMatch(/#1235/);
  });
});
