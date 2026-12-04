/**
 * Boards for two costs from the review of #1172, used by the engine's tests and the client's cost-choice tests (loaded
 * there with `import.meta.glob`, as `either-flip-cost.ts` is):
 *
 * - `radiateGame`: Radiate's Action (community pack `human-torch-dh`, `x.human-torch-dh.09`), an event printed with
 *   cost X: "Remove all flame counters from X enemies → change your form, then heal 1 damage for each flame counter
 *   removed this way (to a maximum of 5)." Its cost chooses exactly X enemies (`InPlayCostPick.count` = var `x`).
 * - `energySurgeGame`: Energy Surge (community pack `infamous-iron-man-aqt`), "Remove a counter from a [[Tech]]
 *   upgrade →", with a Uses (charge) Tech upgrade holding its last charge counter and an all-purpose counter.
 */

import { trait } from "@mc/content";
import type { AbilityDefinition, EngineDeps } from "../abilities.js";
import type { InstanceId } from "../ids.js";
import { mustInstance, mustPlayer } from "../query.js";
import type { GameState } from "../state.js";
import { depsOf, stubAbility } from "./abilities.js";
import { stubEvent, stubMinion, stubResource, stubSupport, stubUpgrade } from "./fixtures.js";
import { TREACHERY } from "./scenario.js";
import { copiesOf, gameAtFirstTurn, minionEngagedWith, P1, playerCardIntoPlay } from "./wave3.js";

const RADIATE_ACTION = stubAbility("radiate.action-2", {
  trigger: { kind: "action" },
  minX: 1,
  cost: {
    chooseTargets: {
      slot: "flamed",
      query: { categories: ["minion", "villain"], hasCounter: "flame" },
      min: 1,
      count: { kind: "var", name: "x" },
    },
    spendCounters: { counterType: "flame", amount: 1, all: true, target: { kind: "slot", slot: "flamed" }, bind: "n" },
  },
  effects: [
    { kind: "changeForm", player: { kind: "controller" } },
    {
      kind: "heal",
      target: { kind: "identityOf", player: { kind: "controller" } },
      amount: {
        kind: "min",
        values: [
          { kind: "var", name: "n" },
          { kind: "const", value: 5 },
        ],
      },
    },
  ],
} satisfies AbilityDefinition);
const RADIATE = {
  ...stubEvent({ id: "radiate", cost: 0, abilities: [RADIATE_ACTION.ref] }),
  specialCost: "X" as const,
};
const ENERGY = stubResource({ id: "energy-card", icons: 1, produces: { energy: 1 } });
const GOON = stubMinion({ id: "goon", atk: 1, sch: 1, hp: 9, boostIcons: 0 });
const BRUTE = stubMinion({ id: "brute", atk: 1, sch: 1, hp: 9, boostIcons: 0 });

export const RADIATE_DEPS: EngineDeps = depsOf(RADIATE_ACTION);

function patch(state: GameState, id: InstanceId, fields: object): GameState {
  return { ...state, instances: { ...state.instances, [id]: { ...mustInstance(state, id), ...fields } } };
}

/**
 * P1's first turn holding Radiate and two energy cards (and nothing else), the goon and the brute engaged with
 * `flames` flame counters each, the hero with 8 damage.
 */
export function radiateGame(flames: readonly [number, number] = [4, 3]): {
  readonly state: GameState;
  readonly deps: EngineDeps;
  readonly radiate: InstanceId;
  readonly energy: readonly [InstanceId, InstanceId];
  readonly goon: InstanceId;
  readonly brute: InstanceId;
  readonly hero: InstanceId;
} {
  const base = gameAtFirstTurn({
    cards: [RADIATE, ENERGY, GOON, BRUTE],
    deps: RADIATE_DEPS,
    encounter: [...copiesOf(TREACHERY.id, 25), GOON.id, BRUTE.id],
    deck: [RADIATE.id, ENERGY.id, ENERGY.id, ENERGY.id],
  });
  let state: GameState = {
    ...base,
    players: base.players.map((p) => (p.playerId === P1 ? { ...p, hand: [], deck: [...p.deck, ...p.hand] } : p)),
  };
  const take = (cardId: string): InstanceId => {
    const taken = mustPlayer(state, P1).deck.find((id) => mustInstance(state, id).cardId === cardId);
    if (!taken) throw new Error(`no ${cardId} in P1's deck`);
    state = {
      ...state,
      players: state.players.map((p) =>
        p.playerId === P1 ? { ...p, deck: p.deck.filter((x) => x !== taken), hand: [...p.hand, taken] } : p,
      ),
    };
    return taken;
  };
  const radiate = take(RADIATE.id);
  const energy = [take(ENERGY.id), take(ENERGY.id)] as const;
  const goon = minionEngagedWith(state, GOON.id);
  const brute = minionEngagedWith(goon.state, BRUTE.id);
  const hero = mustPlayer(brute.state, P1).identity.instanceId;
  state = patch(brute.state, goon.id, { counters: { flame: flames[0] } });
  state = patch(state, brute.id, { counters: { flame: flames[1] } });
  state = patch(state, hero, { damage: 8 });
  return { state, deps: RADIATE_DEPS, radiate, energy, goon: goon.id, brute: brute.id, hero };
}

const TECH = trait("Tech");
const SURGE = stubAbility("surge.action", {
  trigger: { kind: "action" },
  cost: {
    chooseTarget: { slot: "tech", query: { categories: ["upgrade"], controller: "you", trait: TECH } },
    spendCounters: { counterType: "any", amount: 1, target: { kind: "slot", slot: "tech" } },
  },
  effects: [
    {
      kind: "addCounters",
      target: { kind: "self" },
      counterType: "mark",
      amount: { kind: "const", value: 1 },
    },
  ],
} satisfies AbilityDefinition);
const SURGE_CARD = stubSupport({ id: "surge", cost: 0, abilities: [SURGE.ref] });
const ARMOR = stubUpgrade({
  id: "armor",
  cost: 0,
  traits: [TECH],
  keywords: [{ name: "uses", count: 3, counterType: "charge" }],
});

export const ENERGY_SURGE_DEPS: EngineDeps = depsOf(SURGE);
export const ENERGY_SURGE_ABILITY = SURGE.ref.id;

/** P1 with the Surge card and Armor (Uses 3 charge) in play, Armor holding 1 charge and 1 all-purpose counter. */
export function energySurgeGame(): {
  readonly state: GameState;
  readonly deps: EngineDeps;
  readonly surge: InstanceId;
  readonly armor: InstanceId;
} {
  const base = gameAtFirstTurn({
    cards: [SURGE_CARD, ARMOR],
    deps: ENERGY_SURGE_DEPS,
    deck: [SURGE_CARD.id, ARMOR.id, SURGE_CARD.id, ARMOR.id],
  });
  const surge = playerCardIntoPlay(base, SURGE_CARD.id);
  const armor = playerCardIntoPlay(surge.state, ARMOR.id);
  const state = patch(armor.state, armor.id, { counters: { charge: 1, allPurpose: 1 } });
  return { state, deps: ENERGY_SURGE_DEPS, surge: surge.id, armor: armor.id };
}
