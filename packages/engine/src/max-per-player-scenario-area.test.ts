/**
 * A per-player maximum and a play into a scenario area (#1359). RRG 1.8 "Max, Maximum" (p. 28): "Max 1 per player"
 * restricts "the number of copies of that card that each player may control in play"; a card played into a scenario
 * area (the mission area, `RuleSpec playDestination`) is under no player's control (owner answer Q32,
 * docs/phase7-wave8.md §4.1). So a player at the maximum may still play another copy into that area, by the play
 * command or by an effect, though not into their own area.
 */

import { flat } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { EngineDeps, RuleSpec } from "./abilities.js";
import type { Command } from "./commands.js";
import { applyCommand, startSession } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { mustInstance, mustPlayer } from "./query.js";
import type { EffectSpec } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubAlly, stubEvent, stubMainScheme, stubSideScheme, stubTreachery, stubVillain } from "./testing/fixtures.js";
import { defaultPick, giveCard } from "./testing/scenario.js";
import { copiesOf, gameAtFirstTurn, P1 } from "./testing/wave3.js";

const AREA = "mission";
const INTO = { scenarioPlayArea: AREA } as const;
const you = { kind: "controller" } as const;

/** An ally printed "Max 1 per player.", cost 0. */
const SCOUT = { ...stubAlly({ id: "scout", cost: 0, atk: 1, thw: 1, hp: 3 }), playRestrictions: { maxPerPlayer: 1 } };
const ERRAND = stubSideScheme({ id: "errand", startingThreat: 5, boostIcons: 0 });
const DESTINATION: RuleSpec = { kind: "playDestination", cards: { categories: ["ally"] }, area: AREA };

const action = (id: string, ...effects: EffectSpec[]) => {
  const ability = stubAbility(`${id}.action`, { trigger: { kind: "action" }, effects });
  return { card: stubEvent({ id, cost: 0, abilities: [ability.ref] }), ability };
};
const OPEN = action(
  "open",
  { kind: "createScenarioPlayArea", name: AREA, closed: true },
  { kind: "putIntoPlay", card: { kind: "find", query: { name: ERRAND.name } }, controller: you, into: INTO },
);
/** "Play an ally from your hand, ignoring its resource cost." */
const RUSH = action("rush", { kind: "playFromHand", player: you, ignoreCost: true, filter: { categories: ["ally"] } });
const deps: EngineDeps = depsOf(OPEN.ability, RUSH.ability);

const SCHEME = stubMainScheme({
  id: "long",
  stages: [{ startingThreat: flat(0), targetThreat: flat(99), acceleration: flat(0) }],
});
const TYRANT = stubVillain({ id: "tyrant", stages: [{ hp: flat(40), atk: 0, sch: 0 }] });
const NOISE = stubTreachery({ id: "noise", boostIcons: 0 });

const playCommand = (id: InstanceId, into = false): Command => ({
  type: "playCard",
  playerId: P1,
  cardInstanceId: id,
  payment: [],
  attachToInstanceId: null,
  ...(into ? { into: INTO } : {}),
});

/** The mission area open and P1 controlling one Scout in their own area. */
function start(): { state: GameState; first: InstanceId } {
  const base = gameAtFirstTurn({
    cards: [ERRAND, SCOUT, NOISE, OPEN.card, RUSH.card],
    deps,
    villain: TYRANT,
    mainScheme: SCHEME,
    encounter: [ERRAND.id, ...copiesOf(NOISE.id, 14)],
    deck: [SCOUT.id, SCOUT.id, SCOUT.id, OPEN.card.id, RUSH.card.id, RUSH.card.id],
    scenarioRuleSpecs: [DESTINATION],
  });
  const heroForm = {
    ...base,
    players: base.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" as const } })),
  };
  const open = giveCard(heroForm, P1, OPEN.card.id);
  let state = driveSession(startSession(open.state), deps, [playCommand(open.id)]).session.state;
  const first = giveCard(state, P1, SCOUT.id);
  const placed = applyCommand(first.state, playCommand(first.id), deps);
  if (!placed.ok) throw new Error(placed.error.message);
  state = driveSession(startSession(placed.state), deps).session.state;
  expect(mustPlayer(state, P1).playArea).toContain(first.id);
  return { state, first: first.id };
}

describe("'Max 1 per player' does not bar a play into a scenario area, which no player controls (#1359)", () => {
  it("the play command: refused into the player's own area, allowed into the mission area", () => {
    const { state } = start();
    const second = giveCard(state, P1, SCOUT.id);
    const own = applyCommand(second.state, playCommand(second.id), deps);
    expect(own.ok).toBe(false);
    if (!own.ok) expect(own.error.message).toBe("max 1 per player");
    const mission = applyCommand(second.state, playCommand(second.id, true), deps);
    expect(mission.ok).toBe(true);
  });

  it("an effect play offers the second copy and plays it into the mission area, under no player's control", () => {
    const { state, first } = start();
    const second = giveCard(state, P1, SCOUT.id);
    const rush = giveCard(second.state, P1, RUSH.card.id);
    const pick = (current: GameState): readonly string[] =>
      current.pendingChoice?.options.some((o) => o.optionId === second.id) ? [second.id] : defaultPick(current);
    const done = driveSession(startSession(rush.state), deps, [playCommand(rush.id)], pick).session.state;
    expect(mustPlayer(done, P1).playArea).toEqual(expect.arrayContaining([first]));
    expect(mustPlayer(done, P1).playArea).not.toContain(second.id);
    expect(mustInstance(done, second.id).controllerId).toBeNull();
    expect(mustPlayer(done, P1).hand).not.toContain(second.id);
  });
});
