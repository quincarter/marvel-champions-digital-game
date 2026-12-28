/**
 * A cost with several picks of cards in play, where one card fits more than one of them: the default picks behind
 * `legalActions` find a way to pay whenever there is one (issue #1754, As One!).
 *
 * Source: RRG 1.8 "Cost" (p. 13): a cost is paid in full, with the cards its player chooses; one card pays one part.
 */
import { trait } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition } from "./abilities.js";
import { applyCommand } from "./engine.js";
import { legalActions } from "./legal.js";
import { mustInstance, mustPlayer } from "./query.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { runCommandsPicking } from "./testing/drive.js";
import { stubSupport } from "./testing/fixtures.js";
import { defaultPick } from "./testing/scenario.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const pick = (name: string, min: number) => ({
  slot: name,
  query: { categories: ["support" as const], trait: trait(name) },
  min,
  max: min,
});
/** "Action: Exhaust 2 RED supports, a BLUE support and a GREEN support → draw 1 card." */
const MUSTER_ACTION = stubAbility("muster.action", {
  trigger: { kind: "action" },
  cost: { exhaustCards: [pick("RED", 2), pick("BLUE", 1), pick("GREEN", 1)] },
  effects: [{ kind: "draw", player: { kind: "controller" }, amount: { kind: "const", value: 1 } }],
} satisfies AbilityDefinition);
const MUSTER = stubSupport({ id: "muster", cost: 0, abilities: [MUSTER_ACTION.ref] });
/** "Action: Use an "Action" ability on another support you control." */
const RELAY_ACTION = stubAbility("relay.action", {
  trigger: { kind: "action" },
  effects: [{ kind: "useActionAbility", player: { kind: "controller" }, filter: { name: "muster" } }],
} satisfies AbilityDefinition);
const RELAY = stubSupport({ id: "relay", cost: 0, abilities: [RELAY_ACTION.ref] });
/** "Action: Exhaust a RED support and a BLUE support and spend 1 resource → draw 1 card." */
const PAIR_ACTION = stubAbility("pair.action", {
  trigger: { kind: "action" },
  cost: { exhaustCards: [pick("RED", 1), pick("BLUE", 1)], resources: 1 },
  effects: [{ kind: "draw", player: { kind: "controller" }, amount: { kind: "const", value: 1 } }],
} satisfies AbilityDefinition);
const PAIR = stubSupport({ id: "pair", cost: 0, abilities: [PAIR_ACTION.ref] });
/** A BLUE support with "Resource: Exhaust this → generate a [wild] resource." */
const CRANE_RESOURCE = stubAbility("crane.resource", {
  trigger: { kind: "resource" },
  cost: { exhaustSelf: true },
  generates: { wild: 1 },
  effects: [],
} satisfies AbilityDefinition);
const CRANE = stubSupport({ id: "crane", cost: 0, traits: [trait("BLUE")], abilities: [CRANE_RESOURCE.ref] });
const support = (id: string, ...traits: string[]) => stubSupport({ id, cost: 0, traits: traits.map(trait) });
const RED = support("red", "RED");
const RED_BLUE = support("red-blue", "RED", "BLUE");
const BLUE_GREEN = support("blue-green", "BLUE", "GREEN");
const RED_GREEN = support("red-green", "RED", "GREEN");
const deps = depsOf(MUSTER_ACTION, RELAY_ACTION, PAIR_ACTION, CRANE_RESOURCE);

function example(supports: readonly ReturnType<typeof support>[]) {
  const cards = [MUSTER, RELAY, PAIR, CRANE, RED, RED_BLUE, BLUE_GREEN, RED_GREEN];
  let state = gameAtFirstTurn({ cards, deps, players: 1, deck: cards.flatMap((card) => [card.id, card.id, card.id]) });
  for (const card of [MUSTER, ...supports]) state = playerCardIntoPlay(state, card.id).state;
  const actions = legalActions(state, P1, deps);
  if (actions.kind !== "turn") throw new Error(actions.kind);
  const found = actions.legal.find((entry) => entry.action.kind === "useAbility");
  return { state, found };
}

const emptyHand = (state: GameState): GameState => ({
  ...state,
  players: state.players.map((player) => ({ ...player, deck: [...player.deck, ...player.hand], hand: [] })),
});

describe("default picks when one card fits several parts of a cost", () => {
  it("leaves each later pick a card, through a chain of overlaps", () => {
    // The first two RED supports in play are the only way to a BLUE and a GREEN one, so both must be passed over.
    const { state, found } = example([RED_BLUE, RED_GREEN, RED, RED]);
    expect(found).toBeDefined();
    const result = applyCommand(state, found!.example, deps);
    if (!result.ok) throw new Error(result.error.message);
    const supports = mustPlayer(result.state, P1).playArea.map((id) => mustInstance(result.state, id));
    expect(supports.filter((card) => card.exhausted)).toHaveLength(4);
  });

  it("does the same when another card uses the ability", () => {
    const { state } = example([RED_BLUE, RED_GREEN, RED, RED]);
    const relay = playerCardIntoPlay(state, RELAY.id);
    const after = runCommandsPicking(relay.state, deps, defaultPick, {
      type: "useAbility",
      playerId: P1,
      cardInstanceId: relay.id,
      abilityId: RELAY_ACTION.ref.id,
      payment: [],
    }).state;
    const supports = mustPlayer(after, P1).playArea.map((id) => mustInstance(after, id));
    expect(supports.filter((card) => card.exhausted)).toHaveLength(4);
  });

  it("leaves the card that pays the resource out of every part, not only the first", () => {
    // Red and the RED/BLUE support pay the two parts; Crane, the only resource, must not be the BLUE one.
    let state = emptyHand(example([RED_BLUE, RED, CRANE]).state);
    const pair = playerCardIntoPlay(state, PAIR.id);
    state = pair.state;
    const actions = legalActions(state, P1, deps);
    if (actions.kind !== "turn") throw new Error(actions.kind);
    const found = actions.legal.find((l) => l.action.kind === "useAbility" && l.action.instanceId === pair.id);
    expect(found).toBeDefined();
    expect(applyCommand(state, found!.example, deps).ok).toBe(true);
  });

  it("is not offered with enough cards for each part but too few for all of them", () => {
    expect(example([RED_BLUE, RED_GREEN, BLUE_GREEN]).found).toBeUndefined();
  });
});
