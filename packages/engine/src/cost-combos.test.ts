/**
 * `LegalAction.combos` (#1242 limit 2): which of an action's targets, branches, controllers, helpers and X values pay
 * together, listed only when the flat lists would pair them wrongly.
 */
import { describe, expect, it } from "vitest";
import type { AbilityCost } from "./abilities.js";
import type { Command } from "./commands.js";
import { combosOf, mergedCombos, overOfferedCombos } from "./cost-combos.js";
import { applyCommand } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { legalActions, type LegalAction } from "./legal.js";
import { mustPlayer } from "./query.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubResource, stubSupport } from "./testing/fixtures.js";
import { giveCards } from "./testing/scenario.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

/** "Action: Choose a card in your hand, and either spend a [mental] or spend an [energy] resource → [nothing]." */
const PICK_ACTION = stubAbility("pick.action", {
  trigger: { kind: "action" },
  cost: {
    chooseCard: { slot: "picked", from: { zone: "hand", player: "you" } },
    either: [{ resources: { mental: 1 } }, { resources: { energy: 1 } }],
  } satisfies AbilityCost,
  effects: [],
});
const PICK = stubSupport({ id: "pick", cost: 0, abilities: [PICK_ACTION.ref] });
const MENTAL = stubResource({ id: "mental", icons: 0, produces: { mental: 1 } });
const ENERGY = stubResource({ id: "energy", icons: 0, produces: { energy: 1 } });
const WILD = stubResource({ id: "wild", icons: 0, produces: { wild: 1 } });
const deps = depsOf(PICK_ACTION);

/** Solo, `PICK` in play and P1 holding exactly `cards`, in order. */
function holding(...cards: readonly string[]): { state: GameState; card: InstanceId; ids: readonly InstanceId[] } {
  const own = [PICK, MENTAL, ENERGY, WILD];
  const start = gameAtFirstTurn({ players: 1, cards: own, deps, deck: [...own, ...own].map((c) => c.id) });
  const put = playerCardIntoPlay(start, PICK.id);
  const given = giveCards(put.state, P1, ...cards);
  const player = mustPlayer(given.state, P1);
  const rest = player.hand.filter((id) => !given.ids.includes(id));
  const state: GameState = {
    ...given.state,
    players: given.state.players.map((p) =>
      p.playerId === P1 ? { ...p, hand: [...given.ids], discard: [...p.discard, ...rest] } : p,
    ),
  };
  return { state, card: put.id, ids: given.ids };
}

function offered(state: GameState, card: InstanceId): LegalAction {
  const actions = legalActions(state, P1, deps);
  if (actions.kind !== "turn") throw new Error(actions.kind);
  const legal = actions.legal.find((entry) => entry.action.kind === "useAbility" && entry.action.instanceId === card);
  if (!legal) throw new Error("not offered");
  return legal;
}

const use = (card: InstanceId, picked: InstanceId, branch: number, pay: InstanceId): Command => ({
  type: "useAbility",
  playerId: P1,
  cardInstanceId: card,
  abilityId: PICK_ACTION.ref.id,
  payment: [{ fromHand: pay }],
  costChoices: { picked: [picked] },
  costSelection: { branch },
});

describe("`LegalAction.combos`: which choices pay together (#1242)", () => {
  it("choosing the [mental] leaves only branch 1, the [energy] only branch 0: combos list exactly those pairs", () => {
    const t = holding(MENTAL.id, ENERGY.id);
    const [mental, energy] = t.ids as [InstanceId, InstanceId];
    const legal = offered(t.state, t.card);
    // The flat lists pair every target with every branch …
    expect(legal.targets).toEqual([mental, energy]);
    expect(legal.costBranches).toEqual([0, 1]);
    // … so the pairs that pay are listed.
    expect(legal.combos).toEqual([
      { target: mental, branch: 1 },
      { target: energy, branch: 0 },
    ]);
    // And they are what the engine accepts.
    expect(applyCommand(t.state, use(t.card, mental, 1, energy), deps).ok).toBe(true);
    expect(applyCommand(t.state, use(t.card, energy, 0, mental), deps).ok).toBe(true);
    expect(applyCommand(t.state, use(t.card, mental, 0, energy), deps).ok).toBe(false);
  });

  it("with a wild beside them every pairing pays: no combos, the action listed as before", () => {
    const t = holding(MENTAL.id, ENERGY.id, WILD.id);
    const legal = offered(t.state, t.card);
    expect(legal.costBranches).toEqual([0, 1]);
    expect(legal.targets).toHaveLength(3);
    expect(legal.combos).toBeUndefined();
  });
});

describe("`overOfferedCombos` and `mergedCombos`", () => {
  const A = "A" as InstanceId;
  const B = "B" as InstanceId;
  const base = (over: Partial<LegalAction>): LegalAction => ({
    action: { kind: "useAbility", instanceId: A, abilityId: PICK_ACTION.ref.id },
    example: { type: "endTurn", playerId: P1 } as unknown as Command,
    targets: [],
    blockedTargets: [],
    needsPayment: true,
    ...over,
  });

  it("one list varying never over-offers; two whose product is all paid neither", () => {
    expect(overOfferedCombos([{ target: A }, { target: B }])).toBeUndefined();
    const full = [0, 1].flatMap((branch) => [A, B].map((target) => ({ target, branch })));
    expect(overOfferedCombos(full)).toBeUndefined();
    expect(overOfferedCombos(full.slice(1))).toHaveLength(3);
  });

  it("two trials, each exact alone, merged: their own pairs, X values kept per trial", () => {
    const a = base({ targets: [A], costBranches: [0], costX: [1, 2] });
    const b = base({ targets: [B], costBranches: [1], costX: [3] });
    const merged = base({ targets: [A, B], costBranches: [0, 1], costX: [1, 2, 3] });
    expect(mergedCombos(a, b, merged)).toEqual([
      { target: A, branch: 0, x: [1, 2] },
      { target: B, branch: 1, x: [3] },
    ]);
    // A trial that pays everything the other does, and more, leaves nothing over-offered.
    expect(mergedCombos(merged, a, merged)).toBeUndefined();
  });

  it("the flat pairings of a verdict with helpers: each part's payers with each target", () => {
    const legal = base({ targets: [A], costHelp: [{ part: "damageSelf", payers: [P1, "p2" as typeof P1] }] });
    expect(combosOf(legal)).toEqual([
      { target: A, payers: { damageSelf: P1 } },
      { target: A, payers: { damageSelf: "p2" } },
    ]);
  });
});
