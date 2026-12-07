/**
 * `LegalAction.combos` with a cost's X judged for each paying variant (`withVariantX` in `legal.ts`; Codex review of
 * PR #1285): an X one target or one helper pays is offered with that target or helper only.
 *
 * No cost the engine has yet lets X's range turn on the target a cost picks or on who pays a part (a deck or a hand too
 * short for X does not stop a discard, and a damage cost has no ceiling), so `payableCostX` is stubbed to read them:
 * the rest of `legalActions` and the commands it lists run as they are.
 */
import { describe, expect, it, vi } from "vitest";
import type { AbilityCost, AbilityDefinition } from "./abilities.js";
import type { CostChoices, CostSelection } from "./commands.js";
import type { InstanceId } from "./ids.js";

const xs = vi.hoisted(() => ({
  of: null as null | ((choices: CostChoices, selection: CostSelection) => readonly number[] | null),
}));
vi.mock("./actions.js", async (original) => {
  const actual = await original<typeof import("./actions.js")>();
  return {
    ...actual,
    payableCostX: (...args: Parameters<typeof actual.payableCostX>) =>
      xs.of?.(args[5], args[6] ?? {}) ?? actual.payableCostX(...args),
  };
});

import { legalActions, type LegalAction } from "./legal.js";
import { mustInstance, mustPlayer } from "./query.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubResource, stubSideScheme, stubSupport, stubUpgrade } from "./testing/fixtures.js";
import { giveCards } from "./testing/scenario.js";
import { encounterCardInVillainArea, gameAtFirstTurn, P1, P2, playerCardIntoPlay } from "./testing/wave3.js";

const x = { kind: "var", name: "x" } as const;
/** "Action: Choose a card in your hand and choose X →." */
const PICK_ACTION = stubAbility("pick-x.action", {
  trigger: { kind: "action" },
  cost: {
    chooseCard: { slot: "picked", from: { zone: "hand", player: "you" } },
    chooseX: { min: 1, max: 3, bind: "x" },
  } satisfies AbilityCost,
  effects: [],
});
const PICK = stubSupport({ id: "pick-x", cost: 0, abilities: [PICK_ACTION.ref] });
/** "While paying costs on attached card, any player may help pay those costs." */
const HELP_RULE = stubAbility("help-x.constant", {
  trigger: { kind: "constant", rules: [{ kind: "costsPayableByAnyPlayer", card: { hostOfSelf: true } }] },
  effects: [],
} satisfies AbilityDefinition);
const HELP = stubUpgrade({ id: "help-x", cost: 0, abilities: [HELP_RULE.ref] });
/** A side scheme: "Action: Choose X and take X damage →." */
const HURT_ACTION = stubAbility("hurt-x.action", {
  trigger: { kind: "action" },
  cost: { chooseX: { min: 1, max: 3, bind: "x" }, damageSelf: x } satisfies AbilityCost,
  effects: [],
});
const HURT = stubSideScheme({ id: "hurt-x", startingThreat: 3, boostIcons: 0, abilities: [HURT_ACTION.ref] });
const PLAIN = stubResource({ id: "plain-x", icons: 1 });
const deps = depsOf(PICK_ACTION, HELP_RULE, HURT_ACTION);
const CARDS = [PICK, HELP, HURT, PLAIN];

function offered(state: GameState, card: InstanceId): LegalAction {
  const actions = legalActions(state, P1, deps);
  if (actions.kind !== "turn") throw new Error(actions.kind);
  const legal = actions.legal.find((entry) => entry.action.kind === "useAbility" && entry.action.instanceId === card);
  if (!legal) throw new Error("not offered");
  return legal;
}

describe("X judged for each paying variant (#1242)", () => {
  it("two targets with different X ranges: each X is offered with its own target only", () => {
    const start = gameAtFirstTurn({ players: 1, cards: CARDS, deps, deck: [PICK.id, PLAIN.id, PLAIN.id, PLAIN.id] });
    const put = playerCardIntoPlay(start, PICK.id);
    const given = giveCards(put.state, P1, PLAIN.id, PLAIN.id);
    const [a, b] = given.ids as [InstanceId, InstanceId];
    const player = mustPlayer(given.state, P1);
    const state: GameState = {
      ...given.state,
      players: given.state.players.map((p) =>
        p.playerId === P1
          ? { ...p, hand: [a, b], discard: [...p.discard, ...player.hand.filter((id) => id !== a && id !== b)] }
          : p,
      ),
    };
    // A pays X 1 only; B pays 2 or 3.
    xs.of = (choices) => (choices.picked?.[0] === a ? [1] : choices.picked?.[0] === b ? [2, 3] : null);
    try {
      const legal = offered(state, put.id);
      expect(legal.targets).toEqual([a, b]);
      expect(legal.costX).toEqual([1, 2, 3]);
      expect(legal.combos).toEqual([
        { target: a, x: [1] },
        { target: b, x: [2, 3] },
      ]);
    } finally {
      xs.of = null;
    }
  });

  it("two helpers with different X ranges: each X is offered with its own payer only", () => {
    const start = gameAtFirstTurn({
      players: 2,
      cards: CARDS,
      deps,
      deck: [HELP.id, PLAIN.id, PLAIN.id, PLAIN.id, PLAIN.id, PLAIN.id],
      encounter: [HURT.id],
    });
    const scheme = encounterCardInVillainArea(start, HURT.id, 3);
    const help = playerCardIntoPlay(scheme.state, HELP.id, P1);
    const state: GameState = {
      ...help.state,
      instances: {
        ...help.state.instances,
        [help.id]: { ...mustInstance(help.state, help.id), attachedTo: scheme.id },
        [scheme.id]: { ...mustInstance(help.state, scheme.id), attachments: [help.id] },
      },
    };
    // The user takes 1 to 3 damage; the helper only 1.
    xs.of = (_choices, selection) => (selection.paidBy?.damageSelf === P2 ? [1] : [1, 2, 3]);
    try {
      const legal = offered(state, scheme.id);
      expect(legal.costHelp).toEqual([{ part: "damageSelf", payers: [P1, P2] }]);
      expect(legal.costX).toEqual([1, 2, 3]);
      expect(legal.combos).toEqual([
        { target: null, payers: { damageSelf: P1 }, x: [1, 2, 3] },
        { target: null, payers: { damageSelf: P2 }, x: [1] },
      ]);
    } finally {
      xs.of = null;
    }
  });
});
