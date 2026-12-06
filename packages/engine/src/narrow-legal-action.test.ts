/**
 * `narrowLegalAction` (#1242): a legal action whose choices pay only in some pairings (a cost with each player
 * discarding from hand, where one pick pays one branch and target and another pick another) narrows its later choices
 * to those that pay with the ones already made.
 */

import { describe, expect, it } from "vitest";
import type { Command } from "./commands.js";
import { instanceId, playerId } from "./ids.js";
import { narrowLegalAction, type LegalAction } from "./legal.js";

const P1 = playerId("p1");
const P2 = playerId("p2");
const [A, B, C] = ["a", "b", "c"].map(instanceId);
const BASE: LegalAction = {
  action: { kind: "useAbility", instanceId: A!, abilityId: "x.action" as never },
  example: { type: "pass", playerId: P1 } as unknown as Command,
  targets: [B!, C!],
  blockedTargets: [],
  needsPayment: true,
  costBranches: [0, 1],
  costXByBranch: [[1, 2], [3]],
  costHelp: [{ part: "damageSelf", payers: [P1, P2] }],
  costCombos: [
    {
      targets: [B!],
      costBranches: [0],
      costXByBranch: [[1, 2], undefined],
      costHelp: [{ part: "damageSelf", payers: [P1] }],
    },
    {
      targets: [C!],
      costBranches: [1],
      costXByBranch: [undefined, [3]],
      costHelp: [{ part: "damageSelf", payers: [P2] }],
    },
  ],
};

describe("`narrowLegalAction` (#1242)", () => {
  it("with nothing picked yet, every choice is offered", () => {
    const open = narrowLegalAction(BASE, {});
    expect(open.targets).toEqual([B, C]);
    expect(open.costBranches).toEqual([0, 1]);
  });

  it("a target picked narrows the branches, X values and helpers to those that pay with it", () => {
    const withC = narrowLegalAction(BASE, { target: C! });
    expect(withC.costBranches).toEqual([1]);
    expect(withC.costXByBranch).toEqual([undefined, [3]]);
    expect(withC.costHelp).toEqual([{ part: "damageSelf", payers: [P2] }]);
  });

  it("a branch picked narrows the targets to those that pay with it", () => {
    const branch0 = narrowLegalAction(BASE, { branch: 0 });
    expect(branch0.targets).toEqual([B]);
    expect(branch0.costHelp).toEqual([{ part: "damageSelf", payers: [P1] }]);
  });

  it("a pairing no combo pays, or an action with no combos, is left as it is", () => {
    expect(narrowLegalAction(BASE, { target: B!, branch: 1 })).toBe(BASE);
    const { costCombos: _combos, ...plain } = BASE;
    expect(narrowLegalAction(plain, { branch: 0 })).toBe(plain);
  });
});
