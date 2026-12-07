/**
 * Narrowing later choices to the ones that pay with earlier picks (`LegalAction.combos`, #1242). The legal action is
 * written out as the engine reports one (`packages/engine/src/cost-combos.test.ts` shows the engine listing it): no
 * card in the pool has a cost whose lists over-offer.
 */
import type { Command, InstanceId, LegalAction, PlayerId } from "@mc/engine";
import { describe, expect, test } from "vitest";
import { impliedCostSelection, mergedCostSelection } from "./cost-choice-model.js";
import { narrowedByCombos, narrowedHelpPrompt, soleNarrowedTarget } from "./cost-combos.js";

const A = "card-a" as InstanceId;
const B = "card-b" as InstanceId;
const ME = "p1" as PlayerId;
const YOU = "p2" as PlayerId;

const entry = (over: Partial<LegalAction>): LegalAction => ({
  action: { kind: "useAbility", instanceId: "source" as InstanceId, abilityId: "pick.action" as never },
  example: { type: "useAbility" } as unknown as Command,
  targets: [A, B],
  blockedTargets: [],
  needsPayment: true,
  ...over,
});
/** An either/or cost's entry: branches 0 and 1 both listed. */
const either = (over: Partial<LegalAction>): LegalAction => entry({ costBranches: [0, 1], ...over });

describe("narrowedByCombos", () => {
  const paired = either({
    combos: [
      { target: A, branch: 0 },
      { target: B, branch: 1 },
    ],
  });

  test("target A pays only on branch 0: picking A offers branch 0 alone, never A with branch 1", () => {
    const narrowed = narrowedByCombos(paired, { target: A });
    expect(narrowed.costBranches).toEqual([0]);
    expect(narrowed.combos).toEqual([{ target: A, branch: 0 }]);
    // One branch left, so it is the one the payment reads, with no question asked.
    expect(impliedCostSelection(narrowed)).toEqual({ branch: 0 });
    expect(narrowedByCombos(paired, { target: B }).costBranches).toEqual([1]);
  });

  test("a pick no combo pays never empties the lists: the entry is kept as it is, for the engine to judge", () => {
    expect(narrowedByCombos(paired, { target: A, branch: 1 })).toBe(paired);
  });

  test("an action with no combos is returned as it is", () => {
    const flat = either({});
    expect(narrowedByCombos(flat, { target: A, branch: 1 })).toBe(flat);
  });

  test("X: the values listed for the picked target on its branch", () => {
    const narrowed = narrowedByCombos(
      either({
        costXByBranch: [[1, 2, 3], [4]],
        combos: [
          { target: A, branch: 0, x: [1, 2] },
          { target: B, branch: 0, x: [3] },
          { target: B, branch: 1, x: [4] },
        ],
      }),
      { target: A },
    );
    expect(narrowed.costBranches).toEqual([0]);
    expect(narrowed.costXByBranch).toEqual([[1, 2], []]);
    expect(mergedCostSelection(narrowed, { branch: 0 })).toEqual({ branch: 0 });
  });

  test("helpers: the chosen payer narrows the targets; a seat narrows the targets too", () => {
    const helped = entry({
      controllers: [ME, YOU],
      costHelp: [{ part: "damageSelf", payers: [ME, YOU] }],
      combos: [
        { target: A, controllerId: ME, payers: { damageSelf: ME } },
        { target: B, controllerId: YOU, payers: { damageSelf: YOU } },
      ],
    });
    expect(narrowedByCombos(helped, { payers: { damageSelf: YOU } }).targets).toEqual([B]);
    const seated = narrowedByCombos(helped, { controllerId: ME });
    expect(seated.targets).toEqual([A]);
    expect(seated.costHelp).toEqual([{ part: "damageSelf", payers: [ME] }]);
  });

  test("no combo names X: the X list stands as the engine gave it", () => {
    const narrowed = narrowedByCombos(
      either({
        costX: [1, 2],
        combos: [
          { target: A, branch: 0 },
          { target: B, branch: 1 },
        ],
      }),
      { target: A },
    );
    expect(narrowed.costX).toEqual([1, 2]);
  });

  test("one target left: `soleNarrowedTarget` names it; none for a flat entry or several targets", () => {
    expect(soleNarrowedTarget(narrowedByCombos(paired, { branch: 1 }))).toBe(B);
    expect(soleNarrowedTarget(paired)).toBeNull();
    expect(soleNarrowedTarget(either({ targets: [A] }))).toBeNull();
  });

  test("the next help question offers only payers that pay with the answers so far, never none", () => {
    const helped = entry({
      costHelp: [
        { part: "damageSelf", payers: [ME, YOU] },
        { part: "discardFromDeck", payers: [ME, YOU] },
      ],
      combos: [
        { target: A, payers: { damageSelf: ME, discardFromDeck: YOU } },
        { target: B, payers: { damageSelf: YOU, discardFromDeck: ME } },
      ],
    });
    const prompt = { part: "discardFromDeck" as const, options: [{ playerId: ME }, { playerId: YOU }] };
    expect(narrowedHelpPrompt(helped, prompt, [["damageSelf", ME]]).options).toEqual([{ playerId: YOU }]);
    // An answer no combo pairs with: the question is asked as it was.
    expect(narrowedHelpPrompt(helped, prompt, [["damageSelf", "p3" as PlayerId]]).options).toEqual(prompt.options);
  });
});
