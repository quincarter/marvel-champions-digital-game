/**
 * A limited resource ability whose own cost an interrupt prevents (issue #1235, Codex review of #1290) does not count
 * toward its limit: a prevented "take damage" cost is unpaid (RRG 1.8 "Cost" p. 14), so initiation aborts at step 5
 * ("Initiating Abilities", p. 24), and only a canceled ability counts toward "Limit" (p. 26). Synthetic cards shaped
 * like Symbiotic Bond ("Resource (limit once per phase): take 1 damage → generate a resource") and Wiggle Room (an
 * interrupt preventing damage), here a forced one limited to once per phase so the retry's cost is paid.
 */

import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EngineDeps } from "./abilities.js";
import type { Command, Payment } from "./commands.js";
import { replay } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId } from "./ids.js";
import { legalActions } from "./legal.js";
import { mustInstance, mustPlayer } from "./query.js";
import type { EffectSpec } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { runCommandsPicking } from "./testing/drive.js";
import { stubEvent, stubResource, stubSupport } from "./testing/fixtures.js";
import { defaultPick, giveCards } from "./testing/scenario.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const YOUR_IDENTITY = { categories: ["identity"], controller: "you" } as const;

/** "Resource (limit once per phase): Take 1 damage → generate a [wild] resource." */
const BOND_RESOURCE = stubAbility("bond.resource", {
  trigger: { kind: "resource" },
  cost: { damageSelf: 1 },
  generates: { kind: "amount", resource: "wild", amount: { kind: "const", value: 1 } },
  limit: { count: 1, period: "phase" },
  effects: [],
} as Omit<AbilityDefinition, "id">);
const BOND = stubSupport({ id: "bond", cost: 0, abilities: [BOND_RESOURCE.ref] });

/** "Forced Interrupt (limit once per phase): when your identity would take damage, prevent all of it." */
const WIGGLE_ABILITY = stubAbility("wiggle.interrupt", {
  trigger: { kind: "interrupt", forced: true, on: { on: "dealDamage", targetIs: YOUR_IDENTITY } },
  limit: { count: 1, period: "phase" },
  effects: [{ kind: "preventDamage" }],
} as Omit<AbilityDefinition, "id">);
const WIGGLE = stubSupport({ id: "wiggle", cost: 0, abilities: [WIGGLE_ABILITY.ref] });

const MARK: EffectSpec = {
  kind: "addCounters",
  target: { kind: "identityOf", player: { kind: "controller" } },
  counterType: "resolved",
  amount: { kind: "const", value: 1 },
};
const MARK_ACTION = stubAbility("mark.action", { trigger: { kind: "action" }, effects: [MARK] });
const ONE = stubEvent({ id: "cost-one", cost: 1, abilities: [MARK_ACTION.ref] });
const SPARE = stubResource({ id: "spare", icons: 1, produces: { energy: 1 } });

const ALL_CARDS = [BOND, WIGGLE, ONE, SPARE];
const deps: EngineDeps = depsOf(BOND_RESOURCE, WIGGLE_ABILITY, MARK_ACTION);

interface Table {
  readonly state: GameState;
  readonly bond: InstanceId;
  readonly first: InstanceId;
  readonly second: InstanceId;
  readonly spares: readonly InstanceId[];
}

/** Bond and Wiggle in play, two 1-cost events and `spares` resource cards in hand. */
function table(spares: number): Table {
  let state = gameAtFirstTurn({ cards: ALL_CARDS, deps, deck: [...ALL_CARDS.map((c) => c.id), ONE.id, SPARE.id] });
  state = { ...state, players: state.players.map((p) => ({ ...p, hand: [], deck: [...p.hand, ...p.deck] })) };
  const inPlay = (id: string): InstanceId => {
    const placed = playerCardIntoPlay(state, id as never);
    state = placed.state;
    return placed.id;
  };
  const bond = inPlay(BOND.id);
  inPlay(WIGGLE.id);
  const given = giveCards(state, P1, ONE.id, ONE.id, ...Array.from({ length: spares }, () => SPARE.id));
  const [first, second, ...spareIds] = given.ids as [InstanceId, InstanceId, ...InstanceId[]];
  return { state: given.state, bond, first, second, spares: spareIds };
}

const bondUse = (t: Table): Payment => ({ ability: { instanceId: t.bond, abilityId: BOND_RESOURCE.ref.id } });
const play = (card: InstanceId, payment: readonly Payment[]): Command => ({
  type: "playCard",
  playerId: P1,
  cardInstanceId: card,
  payment,
  attachToInstanceId: null,
});

/** Runs `command`, covering a shortfall with `cover` (option ids) and answering anything else by default. */
function run(state: GameState, command: Command, cover: (state: GameState) => readonly string[] = () => []) {
  const pick = (current: GameState): readonly string[] => {
    const choice = current.pendingChoice;
    if (choice?.prompt.kind === "spendResources" && choice.prompt.shortfall) return cover(current);
    return defaultPick(current);
  };
  const { state: after, events, session } = runCommandsPicking(state, deps, pick, command);
  const replayed = replay(session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(after);
  return { state: after, events };
}

const bondUses = (state: GameState, t: Table): number => state.abilityUses[`${t.bond}:${BOND_RESOURCE.ref.id}`] ?? 0;
const resolvedCount = (state: GameState): number =>
  mustInstance(state, mustPlayer(state, P1).identity.instanceId).counters["resolved"] ?? 0;
const ofType = <T extends GameEvent["type"]>(events: readonly GameEvent[], type: T) =>
  events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);

/** The play of `card` legalActions lists, if any: with Bond the only source left, its example pays with Bond. */
function listedPlay(state: GameState, card: InstanceId) {
  const actions = legalActions(state, P1, deps);
  if (actions.kind !== "turn") throw new Error(`not the player's turn: ${actions.kind}`);
  return actions.legal.find((a) => a.action.kind === "playCard" && a.action.instanceId === card);
}

describe("a limited resource ability whose cost is prevented does not count toward its limit (#1235)", () => {
  it.each([
    ["the payment covered by a hand card", 1],
    ["the play abandoned with nothing to cover it", 0],
  ] as const)("%s: the same ability is offered and used again in the phase", (_, spares) => {
    const t = table(spares);
    const cover = (s: GameState) =>
      t.spares.length > 0 ? [s.pendingChoice!.options.find((o) => o.optionId === `hand:${t.spares[0]}`)!.optionId] : [];
    const failed = run(t.state, play(t.first, [bondUse(t)]), cover);
    expect(ofType(failed.events, "resourceCostNotPaid")).toHaveLength(1);
    expect(ofType(failed.events, "abilityUseReverted")).toEqual([
      expect.objectContaining({ instanceId: t.bond, abilityId: BOND_RESOURCE.ref.id, uses: 0 }),
    ]);
    expect(bondUses(failed.state, t)).toBe(0);
    expect(resolvedCount(failed.state)).toBe(spares);

    // Wiggle's limit is used, so the retry's damage is taken: the cost is paid and the use counts.
    const offered = listedPlay(failed.state, t.second);
    expect(offered).toBeDefined();
    expect((offered!.example as { payment?: readonly Payment[] }).payment).toEqual([bondUse(t)]);
    const retried = run(failed.state, play(t.second, [bondUse(t)]));
    expect(ofType(retried.events, "resourceCostNotPaid")).toEqual([]);
    expect(ofType(retried.events, "abilityUseReverted")).toEqual([]);
    expect(bondUses(retried.state, t)).toBe(1);
    expect(resolvedCount(retried.state)).toBe(spares + 1);
    expect(mustInstance(retried.state, mustPlayer(retried.state, P1).identity.instanceId).damage).toBe(1);
  });
});
