/**
 * "Max 1 TEAM card per player" and an effect that puts the card into play (#1359, reported by GarethMagis on Discord:
 * Build Support found a second Guardians of the Galaxy for Star-Lord, who already controlled one).
 *
 * RRG 1.8 "Max, Maximum" (p. 28): "'Max 1 per player' is player specific, and restricts the number of copies of that
 * card that each player may control in play at a given time. A player cannot take control of another copy of a 'Max 1
 * per player' card they already control." "Max 1 TEAM card per player" counts every TEAM card the player controls
 * (docs/phase7-wave6.md §3.28), and like "Max 1 per player" it limits control, so "Play, Put into Play" (p. 32) does
 * not lift it: the card is offered, asked about and admitted only under a player who controls no TEAM card, the same
 * check the play command makes (`playerControlLimitFault`).
 *
 * Synthetic cards: two TEAM supports printed "Play under any player's control. Max 1 TEAM card per player." (Guardians
 * of the Galaxy, `nebu` 22033; Uncanny X-Force, `next_evol` 40022) and Build Support's search-and-put-into-play.
 */

import type { AnyCard, SupportCard, UpgradeCard } from "@mc/content";
import { trait } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { EngineDeps } from "./abilities.js";
import type { Command } from "./commands.js";
import { applyCommand, replay, startSession } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId, PlayerId } from "./ids.js";
import { locateCard, mustInstance, mustPlayer } from "./query.js";
import { playerControlLimitFault } from "./rules.js";
import { canEnterPlayUnder, matchesQuery } from "./select.js";
import type { EffectSpec, TargetQuery, TargetRef } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubEvent, stubSupport, stubUpgrade } from "./testing/fixtures.js";
import { defaultPick, giveCard } from "./testing/scenario.js";
import { gameAtFirstTurn, P1, P2 } from "./testing/wave3.js";

const you = { kind: "controller" } as const;
const slot = (name: string): TargetRef => ({ kind: "slot", slot: name });
const TEAM = trait("TEAM");
const team = (id: string): SupportCard => ({
  ...stubSupport({ id, cost: 0, traits: [TEAM] }),
  playRestrictions: { anyPlayerControl: true, maxWithTrait: { trait: TEAM, per: "player", max: 1 } },
});
const GUARDIANS = team("guardians");
const X_FORCE = team("x-force");
/** "Play under any player's control. Max 1 per player." (Boot Camp's shape, `wsp` 13016). */
const CAMP: SupportCard = {
  ...stubSupport({ id: "camp", cost: 0 }),
  playRestrictions: { anyPlayerControl: true, maxPerPlayer: 1 },
};
/** "Play under any player's control. Max 1 per player. Your hero gets +1 ATK." (Combat Training, core 01057). */
const TRAINING: UpgradeCard = {
  ...stubUpgrade({ id: "training", cost: 0 }),
  playRestrictions: { anyPlayerControl: true, maxPerPlayer: 1 },
};
/** A support printed "Max 1 per player." only, played under its player's own control. */
const DEN: SupportCard = { ...stubSupport({ id: "den", cost: 0 }), playRestrictions: { maxPerPlayer: 1 } };

/** "Search your deck, discard pile and hand for [name] and put it into play." (Build Support's shape.) */
const fetch = (card: AnyCard) => {
  const effects: EffectSpec[] = [
    {
      kind: "chooseCards",
      slot: "found",
      from: { kind: "zone", zone: ["deck", "discard", "hand"], player: you, filter: { name: card.name } },
      chooser: you,
      min: 0,
      max: 1,
    },
    { kind: "putIntoPlay", card: slot("found"), controller: you },
  ];
  const ability = stubAbility(`fetch-${card.id}.action`, { trigger: { kind: "action" }, effects });
  return { card: stubEvent({ id: `fetch-${card.id}`, cost: 0, abilities: [ability.ref] }), ability };
};
const FETCH_GUARDIANS = fetch(GUARDIANS);
const FETCH_X_FORCE = fetch(X_FORCE);
/** "Play a card from your hand." (an effect play: still a play, RRG 1.8 "Play, Put into Play", p. 32). */
const PLAY_ONE = (() => {
  const effects: EffectSpec[] = [{ kind: "playFromHand", player: you, filter: { name: DEN.name }, optional: true }];
  const ability = stubAbility("play-one.action", { trigger: { kind: "action" }, effects });
  return { card: stubEvent({ id: "play-one", cost: 0, abilities: [ability.ref] }), ability };
})();
/** "Play [name] from your hand, ignoring its resource cost." (Chaos Magic's shape.) */
const playFree = (card: AnyCard) => {
  const effects: EffectSpec[] = [
    { kind: "playFromHand", player: you, filter: { name: card.name }, optional: true, ignoreCost: true },
  ];
  const ability = stubAbility(`free-${card.id}.action`, { trigger: { kind: "action" }, effects });
  return { card: stubEvent({ id: `free-${card.id}`, cost: 0, abilities: [ability.ref] }), ability };
};
/** "Play [name] from your hand." (paying its cost, Team-Building Exercise's shape.) */
const PAY_X_FORCE = (() => {
  const effects: EffectSpec[] = [{ kind: "playFromHand", player: you, filter: { name: X_FORCE.name }, optional: true }];
  const ability = stubAbility("pay-x-force.action", { trigger: { kind: "action" }, effects });
  return { card: stubEvent({ id: "pay-x-force", cost: 0, abilities: [ability.ref] }), ability };
})();
const FREE_CAMP = playFree(CAMP);
const FREE_TRAINING = playFree(TRAINING);
const FREE_X_FORCE = playFree(X_FORCE);
/** "Search for two TEAM cards and put them into play." (no printed card does: the batch case.) */
const FETCH_TWO = (() => {
  const effects: EffectSpec[] = [
    {
      kind: "chooseCards",
      slot: "found",
      from: { kind: "zone", zone: ["deck", "discard", "hand"], player: you, filter: { trait: TEAM } },
      chooser: you,
      min: 2,
      max: 2,
    },
    { kind: "putIntoPlay", card: slot("found"), controller: you, controllerStated: true },
  ];
  const ability = stubAbility("fetch-two.action", { trigger: { kind: "action" }, effects });
  return { card: stubEvent({ id: "fetch-two", cost: 0, abilities: [ability.ref] }), ability };
})();
const deps: EngineDeps = depsOf(
  FETCH_GUARDIANS.ability,
  FETCH_X_FORCE.ability,
  PLAY_ONE.ability,
  FREE_CAMP.ability,
  FREE_X_FORCE.ability,
  FETCH_TWO.ability,
  PAY_X_FORCE.ability,
  FREE_TRAINING.ability,
);
const PLAYER_CARDS: readonly AnyCard[] = [
  GUARDIANS,
  X_FORCE,
  DEN,
  CAMP,
  FETCH_GUARDIANS.card,
  FETCH_X_FORCE.card,
  PLAY_ONE.card,
  FREE_CAMP.card,
  FREE_X_FORCE.card,
  FETCH_TWO.card,
  PAY_X_FORCE.card,
  TRAINING,
  FREE_TRAINING.card,
];

function start(players: 1 | 2 | 3 = 1): GameState {
  return gameAtFirstTurn({
    players,
    cards: PLAYER_CARDS,
    deps,
    deck: [
      ...[1, 2, 3].flatMap(() => [GUARDIANS.id, X_FORCE.id, CAMP.id]),
      ...[1, 2].flatMap(() => [
        FREE_CAMP.card.id,
        FREE_X_FORCE.card.id,
        FETCH_TWO.card.id,
        PAY_X_FORCE.card.id,
        TRAINING.id,
        FREE_TRAINING.card.id,
      ]),
      ...[1, 2, 3].flatMap(() => [FETCH_GUARDIANS.card.id, FETCH_X_FORCE.card.id, DEN.id, PLAY_ONE.card.id]),
    ],
  });
}
const copyOf = (state: GameState, card: AnyCard, player: PlayerId = P1): InstanceId => {
  const seat = mustPlayer(state, player);
  const id = [...seat.deck, ...seat.discard, ...seat.hand].find((i) => state.instances[i]?.cardId === card.id);
  if (!id) throw new Error(`no ${card.id} out of play`);
  return id;
};
const teamIn = (state: GameState, player: PlayerId) =>
  mustPlayer(state, player).playArea.filter((id) =>
    [GUARDIANS.id, X_FORCE.id].includes(mustInstance(state, id).cardId),
  );

/** `player` plays `card`; the control question picks `controlTo`, the search picks `found`. Replays exactly. */
function play(
  state: GameState,
  card: AnyCard,
  { found, controlTo = null, player = P1 }: { found?: InstanceId; controlTo?: PlayerId | null; player?: PlayerId },
) {
  const given = giveCard(state, player, card.id);
  const asked: (readonly string[])[] = [];
  const offered: (readonly string[])[] = [];
  const pick = (current: GameState): readonly string[] => {
    const choice = current.pendingChoice;
    const options = choice?.options.map((o) => o.optionId) ?? [];
    if (choice?.prompt.kind === "choosePlayer" && choice.prompt.slot === "putIntoPlayController") {
      asked.push(options);
      if (controlTo !== null) return [controlTo];
    }
    if (choice?.prompt.kind === "chooseCards") {
      offered.push(options);
      return found !== undefined && options.includes(found) ? [found] : [];
    }
    return defaultPick(current);
  };
  const command: Command = {
    type: "playCard",
    playerId: player,
    cardInstanceId: given.id,
    payment: [],
    attachToInstanceId: null,
  };
  const { session, events } = driveSession(startSession(given.state), deps, [command], pick);
  const replayed = replay(session.log, deps);
  expect(replayed.ok && replayed.state).toEqual(session.state);
  return { state: session.state, events: events as readonly GameEvent[], asked, offered };
}
const refusals = (events: readonly GameEvent[]) => events.filter((e) => e.type === "putIntoPlayRefused");

/** P1 has put a Guardians of the Galaxy into play under their own control. */
function withGuardians(players: 1 | 2 | 3) {
  const base = start(players);
  const first = copyOf(base, GUARDIANS);
  const one = play(base, FETCH_GUARDIANS.card, { found: first, controlTo: P1 });
  expect(teamIn(one.state, P1)).toEqual([first]);
  return { state: one.state, first };
}

describe("'Max 1 TEAM card per player' limits control: an effect that puts a TEAM card into play obeys it (#1359)", () => {
  it("the check reads every TEAM card the player controls, by trait, and never the card itself", () => {
    const { state, first } = withGuardians(2);
    expect(playerControlLimitFault(state, deps, copyOf(state, GUARDIANS), P1)).toBe("max 1 TEAM card per player");
    expect(playerControlLimitFault(state, deps, copyOf(state, X_FORCE), P1)).toBe("max 1 TEAM card per player");
    expect(playerControlLimitFault(state, deps, first, P1)).toBeNull();
    expect(playerControlLimitFault(state, deps, copyOf(state, X_FORCE), P2)).toBeNull();
    expect(canEnterPlayUnder(state, deps, copyOf(state, X_FORCE), P1, null)).toBe(false);
    expect(canEnterPlayUnder(state, deps, copyOf(state, X_FORCE), P2, null)).toBe(true);
  });

  it("solo: a second TEAM card, same title or not, is not offered by the search and does not enter play", () => {
    const { state } = withGuardians(1);
    const guardians = copyOf(state, GUARDIANS);
    const xForce = copyOf(state, X_FORCE);
    const query: TargetQuery = { categories: ["support"], canEnterPlay: you };
    const context = { selfInstanceId: null, controllerId: P1, event: null, bindings: {}, deps };
    expect(matchesQuery(state, guardians, query, context)).toBe(false);
    expect(matchesQuery(state, xForce, query, context)).toBe(false);

    for (const [fetcher, card] of [
      [FETCH_GUARDIANS, guardians],
      [FETCH_X_FORCE, xForce],
    ] as const) {
      const before = locateCard(state, card);
      const tried = play(state, fetcher.card, { found: card });
      expect(teamIn(tried.state, P1)).toHaveLength(1);
      expect(locateCard(tried.state, card)).toEqual(before);
    }
  });

  it("the effect itself refuses a TEAM card under a player at the limit, and logs it", () => {
    // The search here has no `canEnterPlay` filter, so the card is found; the put into play must still refuse it.
    const { state } = withGuardians(1);
    const xForce = copyOf(state, X_FORCE);
    const before = locateCard(state, xForce);
    const tried = play(state, FETCH_X_FORCE.card, { found: xForce });
    expect(tried.offered[0]).toContain(xForce);
    expect(teamIn(tried.state, P1)).toHaveLength(1);
    expect(locateCard(tried.state, xForce)).toEqual(before);
    expect(refusals(tried.events)).toEqual([
      { type: "putIntoPlayRefused", instanceId: xForce, playerId: P1, reason: "maxPerPlayer" },
    ]);
  });

  it("the replay's case: the control question lists only players with no TEAM card, and one is bound without asking", () => {
    const { state, first } = withGuardians(2);
    const second = copyOf(state, GUARDIANS);
    // P1 would pick themself; P2 is the only player who can take it, so nobody is asked.
    const two = play(state, FETCH_GUARDIANS.card, { found: second, controlTo: P1 });
    expect(two.asked).toEqual([]);
    expect(teamIn(two.state, P1)).toEqual([first]);
    expect(teamIn(two.state, P2)).toEqual([second]);
    expect(mustInstance(two.state, second)).toMatchObject({ controllerId: P2, ownerId: P1 });
    expect(refusals(two.events)).toEqual([]);
  });

  it("with three players, the two who can take it are the ones asked about", () => {
    const { state } = withGuardians(3);
    const xForce = copyOf(state, X_FORCE);
    const P3 = state.players[2]!.playerId;
    const two = play(state, FETCH_X_FORCE.card, { found: xForce, controlTo: P3 });
    expect(two.asked).toEqual([[P2, P3]]);
    expect(teamIn(two.state, P3)).toEqual([xForce]);
  });

  it("every player at the limit: the TEAM card is not put into play anywhere", () => {
    const { state } = withGuardians(2);
    const theirs = play(state, FETCH_GUARDIANS.card, { found: copyOf(state, GUARDIANS, P2), player: P2 }).state;
    expect(teamIn(theirs, P2)).toHaveLength(1);
    const xForce = copyOf(theirs, X_FORCE);
    const before = locateCard(theirs, xForce);
    const tried = play(theirs, FETCH_X_FORCE.card, { found: xForce });
    expect(tried.asked).toEqual([]);
    expect(locateCard(tried.state, xForce)).toEqual(before);
    expect(teamIn(tried.state, P1)).toHaveLength(1);
    expect(teamIn(tried.state, P2)).toHaveLength(1);
  });

  it("playing a second TEAM card from hand is refused under a player at the limit, and allowed under another", () => {
    const { state } = withGuardians(2);
    const given = giveCard(state, P1, X_FORCE.id);
    const command = (controllerId: PlayerId): Command => ({
      type: "playCard",
      playerId: P1,
      cardInstanceId: given.id,
      controllerId,
      payment: [],
      attachToInstanceId: null,
    });
    const refused = applyCommand(given.state, command(P1), deps);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.error.message).toBe("max 1 TEAM card per player");
    expect(applyCommand(given.state, command(P2), deps).ok).toBe(true);
  });

  it("an effect play reads 'Max 1 per player' by title too: a second copy is not played from hand", () => {
    const base = start(1);
    const first = giveCard(base, P1, DEN.id);
    const placed = applyCommand(
      first.state,
      { type: "playCard", playerId: P1, cardInstanceId: first.id, payment: [], attachToInstanceId: null },
      deps,
    );
    if (!placed.ok) throw new Error(placed.error.message);
    const second = giveCard(placed.state, P1, DEN.id);
    const tried = play(second.state, PLAY_ONE.card, {});
    const dens = mustPlayer(tried.state, P1).playArea.filter((id) => mustInstance(tried.state, id).cardId === DEN.id);
    expect(dens).toEqual([first.id]);
    expect(mustPlayer(tried.state, P1).hand).toContain(second.id);
  });

  it("an effect play of a 'Play under any player's control' card goes to a player its maximum allows", () => {
    // RRG 1.8 p. 28 and p. 32: P1 controls a Guardians, so Chaos Magic plays X-Force under P2, the only one who can take
    // it, without asking.
    const { state } = withGuardians(2);
    const xForce = giveCard(state, P1, X_FORCE.id);
    const tried = play(xForce.state, FREE_X_FORCE.card, { found: xForce.id, controlTo: P1 });
    expect(tried.asked).toEqual([]);
    expect(teamIn(tried.state, P2)).toEqual([xForce.id]);
    expect(mustInstance(tried.state, xForce.id).controllerId).toBe(P2);

    // "Max 1 per player" by title the same way: a second Boot Camp shaped card goes to P2.
    const first = giveCard(state, P1, CAMP.id);
    const placed = applyCommand(
      first.state,
      { type: "playCard", playerId: P1, cardInstanceId: first.id, payment: [], attachToInstanceId: null },
      deps,
    );
    if (!placed.ok) throw new Error(placed.error.message);
    const second = giveCard(placed.state, P1, CAMP.id);
    const camp = play(second.state, FREE_CAMP.card, { found: second.id, controlTo: P1 });
    expect(camp.asked).toEqual([]);
    expect(mustInstance(camp.state, second.id).controllerId).toBe(P2);
    expect(mustPlayer(camp.state, P2).playArea).toContain(second.id);
  });

  it("an effect play asks who controls it when several players can take it, and plays it under the answer", () => {
    const { state } = withGuardians(3);
    const P3 = state.players[2]!.playerId;
    const xForce = giveCard(state, P1, X_FORCE.id);
    const tried = play(xForce.state, FREE_X_FORCE.card, { found: xForce.id, controlTo: P3 });
    expect(tried.asked).toEqual([[P2, P3]]);
    expect(teamIn(tried.state, P3)).toEqual([xForce.id]);
    expect(mustInstance(tried.state, xForce.id).controllerId).toBe(P3);
  });

  it("an effect play with every player at the limit offers nothing and plays nothing", () => {
    const { state } = withGuardians(2);
    const theirs = play(state, FETCH_GUARDIANS.card, { found: copyOf(state, GUARDIANS, P2), player: P2 }).state;
    const xForce = giveCard(theirs, P1, X_FORCE.id);
    const tried = play(xForce.state, FREE_X_FORCE.card, { found: xForce.id });
    expect(tried.offered).toEqual([]);
    expect(mustPlayer(tried.state, P1).hand).toContain(xForce.id);
  });

  it("one effect putting two TEAM cards into play under one player admits only the first", () => {
    const base = start(1);
    const guardians = copyOf(base, GUARDIANS);
    const xForce = copyOf(base, X_FORCE);
    const given = giveCard(base, P1, FETCH_TWO.card.id);
    const pick = (current: GameState): readonly string[] =>
      current.pendingChoice?.prompt.kind === "chooseCards" ? [guardians, xForce] : defaultPick(current);
    const command: Command = {
      type: "playCard",
      playerId: P1,
      cardInstanceId: given.id,
      payment: [],
      attachToInstanceId: null,
    };
    const { session, events } = driveSession(startSession(given.state), deps, [command], pick);
    expect(teamIn(session.state, P1)).toHaveLength(1);
    expect(refusals(events as readonly GameEvent[])).toHaveLength(1);
  });

  it("an effect play that pays the cost goes to a player its maximum allows too, after the question", () => {
    const { state } = withGuardians(3);
    const P3 = state.players[2]!.playerId;
    const xForce = giveCard(state, P1, X_FORCE.id);
    const tried = play(xForce.state, PAY_X_FORCE.card, { found: xForce.id, controlTo: P3 });
    expect(tried.asked).toEqual([[P2, P3]]);
    expect(mustInstance(tried.state, xForce.id).controllerId).toBe(P3);
    expect(teamIn(tried.state, P3)).toEqual([xForce.id]);
  });

  it("an effect-played upgrade with no 'attach to' text goes on the chosen controller's identity (Combat Training)", () => {
    const base = start(2);
    const identity = (state: GameState, player: PlayerId) => mustPlayer(state, player).identity.instanceId;
    // Nobody controls one: both players are offered, and the answer's identity takes it.
    const first = giveCard(base, P1, TRAINING.id);
    const chosen = play(first.state, FREE_TRAINING.card, { found: first.id, controlTo: P2 });
    expect(chosen.asked).toEqual([[P1, P2]]);
    expect(mustInstance(chosen.state, first.id)).toMatchObject({ attachedTo: identity(chosen.state, P2) });
    expect(mustInstance(chosen.state, first.id).controllerId).toBe(P2);

    // P2 now controls one: a second copy goes to P1 without asking.
    const second = giveCard(chosen.state, P1, TRAINING.id);
    const mine = play(second.state, FREE_TRAINING.card, { found: second.id, controlTo: P2 });
    expect(mine.asked).toEqual([]);
    expect(mustInstance(mine.state, second.id)).toMatchObject({ attachedTo: identity(mine.state, P1) });
  });
});
