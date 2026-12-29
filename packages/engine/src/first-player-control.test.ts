/**
 * docs/phase7-wave3.md §3.13: a card the first player controls (`RuleSpec controlledByFirstPlayer`), a resource ability
 * any player may use (`resource.forAnyPlayer`), and "First Player" actions and interrupts (`firstPlayerOnly`). Synthetic
 * cards shaped like the Milano ("The first player controls the Milano. Piloting — Resource: Exhaust the Milano → generate a
 * [wild] resource for any player."), Blockade ("First Player Action: … remove 3 threat from this scheme.") and the Kree
 * Command Ship ("First Player Interrupt: When a treachery card is revealed from the encounter deck, …").
 *
 * Sources: RRG 1.8 "First Player" (p. 19), "Action" (p. 6), "Resource Ability" (p. 37); MC16 FAQ p. 21 (the Milano).
 */

import type { CardId } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EngineDeps } from "./abilities.js";
import { applyCommand, replay, startSession } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId, PlayerId } from "./ids.js";
import { activeEncounterDeckId, mustInstance, mustPlayer } from "./query.js";
import { controllerOf } from "./select.js";
import type { EffectSpec } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubEnvironment, stubMinion, stubSideScheme, stubSupport, stubTreachery } from "./testing/fixtures.js";
import { defaultPick, giveCard, UPGRADE } from "./testing/scenario.js";
import {
  copiesOf,
  encounterCardInVillainArea,
  gameAtFirstTurn,
  minionEngagedWith,
  onTopOfEncounterDeck,
  P1,
  P2,
  playerCardIntoPlay,
} from "./testing/wave3.js";

const self = { kind: "self" } as const;

const MILANO_CONTROL = stubAbility("milano.constant", {
  trigger: { kind: "constant", rules: [{ kind: "controlledByFirstPlayer", target: { self: true } }] },
  effects: [],
});
const PILOTING: AbilityDefinition = {
  trigger: { kind: "resource", forAnyPlayer: true },
  cost: { exhaustSelf: true },
  generates: { wild: 1 },
  effects: [],
};
const MILANO_PILOTING = stubAbility("milano.resource", PILOTING);
const MILANO = stubSupport({ id: "milano", cost: 0, abilities: [MILANO_CONTROL.ref, MILANO_PILOTING.ref] });

const BLOCKADE_ACTION = stubAbility("blockade.action", {
  trigger: { kind: "action", firstPlayerOnly: true },
  effects: [{ kind: "removeThreat", target: self, amount: { kind: "const", value: 3 } }],
});
const BLOCKADE = stubSideScheme({ id: "blockade", startingThreat: 5, abilities: [BLOCKADE_ACTION.ref] });

const COMMAND_SHIP_INTERRUPT = stubAbility("command-ship.interrupt", {
  trigger: {
    kind: "interrupt",
    forced: false,
    firstPlayerOnly: true,
    on: { on: "encounterCardRevealing", targetIs: { categories: ["treachery"] } },
  },
  effects: [{ kind: "cancelWhenRevealed" }],
});
const COMMAND_SHIP = stubEnvironment({ id: "command-ship", abilities: [COMMAND_SHIP_INTERRUPT.ref] });
const BLANK = stubTreachery({ id: "blank", boostIcons: 0 });

/** Shaped like Black Swan (`mts` 21182b): "… engages the first player. Forced Response: After … engages you, …". */
const FOLLOWS_FIRST = stubAbility("follower.constant", {
  trigger: { kind: "constant", rules: [{ kind: "engagesFirstPlayer" }] },
  effects: [],
});
const FOLLOWER_ENGAGED = stubAbility("follower.response", {
  trigger: {
    kind: "response",
    forced: true,
    on: { on: "minionEngaged", selfIs: "source", playerIs: "controller" },
  },
  effects: [{ kind: "draw", player: { kind: "controller" }, amount: { kind: "const", value: 1 } }],
});
const FOLLOWER = stubMinion({
  id: "follower",
  atk: 0,
  sch: 0,
  hp: 5,
  abilities: [FOLLOWS_FIRST.ref, FOLLOWER_ENGAGED.ref],
});
/** The constant alone: nothing of its own answers its engaging. `runner` also has quickstrike. */
const QUIET = stubMinion({ id: "quiet", atk: 0, sch: 0, hp: 5, abilities: [FOLLOWS_FIRST.ref] });
const RUNNER: typeof QUIET = {
  ...stubMinion({ id: "runner", atk: 1, sch: 0, hp: 5, abilities: [FOLLOWS_FIRST.ref] }),
  keywords: [{ name: "quickstrike" }],
};
/** "Forced Interrupt: When a minion engages you, draw 1 card." */
const WARY = stubAbility("wary.interrupt", {
  trigger: { kind: "interrupt", forced: true, on: { on: "minionEngaged", playerIs: "controller" } },
  effects: [{ kind: "draw", player: { kind: "controller" }, amount: { kind: "const", value: 1 } }],
});
const LOOKOUT = stubSupport({ id: "lookout", cost: 0, abilities: [WARY.ref] });
const CALLED: EffectSpec = {
  kind: "putIntoPlay",
  card: { kind: "slot", slot: "d" },
  controller: { kind: "controller" },
};
/** "Action: Discard the top card of the encounter deck. Put it into play engaged with you." */
const CALL_ACTION = stubAbility("call.action", {
  trigger: { kind: "action" },
  effects: [{ kind: "discardEncounterCards", count: { kind: "const", value: 1 }, bind: "d" }, CALLED],
});
/** Drang III's loop: "Discard the top card … Each time a minion is discarded this way, put it into play engaged with you." */
const LOOP_ACTION = stubAbility("loop.action", {
  trigger: { kind: "action" },
  effects: [
    {
      kind: "discardEncounterCards",
      count: { kind: "const", value: 1 },
      forEachDiscarded: { slot: "d", effects: [CALLED] },
    },
  ],
});
const CALLER = stubSupport({ id: "caller", cost: 0, abilities: [CALL_ACTION.ref, LOOP_ACTION.ref] });

const deps: EngineDeps = depsOf(
  WARY,
  CALL_ACTION,
  LOOP_ACTION,
  FOLLOWS_FIRST,
  FOLLOWER_ENGAGED,
  MILANO_CONTROL,
  MILANO_PILOTING,
  BLOCKADE_ACTION,
  COMMAND_SHIP_INTERRUPT,
);
const CARDS = [MILANO, BLOCKADE, COMMAND_SHIP, BLANK, FOLLOWER, QUIET, RUNNER, LOOKOUT, CALLER];
const ENCOUNTER: readonly CardId[] = [
  FOLLOWER.id,
  QUIET.id,
  RUNNER.id,
  BLOCKADE.id,
  COMMAND_SHIP.id,
  ...copiesOf(BLANK.id, 30),
];

const start = (): GameState =>
  gameAtFirstTurn({
    cards: CARDS,
    deps,
    encounter: ENCOUNTER,
    deck: [MILANO.id, CALLER.id, LOOKOUT.id, ...copiesOf(UPGRADE.id, 2)],
    players: 2,
  });

const endTurn = (playerId: PlayerId) => ({ type: "endTurn", playerId }) as const;

describe("§3.13 a card the first player controls", () => {
  it("moves to the first player's play area, and follows the first player token when it passes", () => {
    // Put under p2 by surgery: the rule moves it to p1, the first player.
    const placed = playerCardIntoPlay(start(), MILANO.id, P2);
    const settled = driveSession(startSession(placed.state), deps, [endTurn(P1)]);
    // During p2's turn of round 1, p1 is still the first player.
    expect(controllerOf(settled.session.state, placed.id)).toBe(P1);
    expect(mustPlayer(settled.session.state, P1).playArea).toContain(placed.id);
    // p2 ends their turn; the villain phase passes the token to p2.
    const nextRound = driveSession(settled.session, deps, [endTurn(P2)]);
    expect(nextRound.session.state.firstPlayerId).toBe(P2);
    expect(controllerOf(nextRound.session.state, placed.id)).toBe(P2);
    expect(mustPlayer(nextRound.session.state, P2).playArea).toContain(placed.id);
    expect(nextRound.events).toContainEqual(
      expect.objectContaining({ type: "controllerChanged", instanceId: placed.id, from: P1, to: P2 }),
    );
    const replayed = replay(nextRound.session.log, deps);
    if (!replayed.ok) throw new Error(replayed.error.message);
    expect(replayed.state).toEqual(nextRound.session.state);
  });

  it("its 'for any player' resource ability pays for a card another player plays", () => {
    const placed = playerCardIntoPlay(start(), MILANO.id, P1);
    // p2's turn, with an upgrade (cost 1) in hand.
    let state = driveSession(startSession(placed.state), deps, [endTurn(P1)]).session.state;
    const upgrade = giveCard(state, P2, UPGRADE.id);
    state = upgrade.state;
    const result = applyCommand(
      state,
      {
        type: "playCard",
        playerId: P2,
        cardInstanceId: upgrade.id,
        payment: [{ ability: { instanceId: placed.id, abilityId: MILANO_PILOTING.ref.id } }],
        attachToInstanceId: null,
      },
      deps,
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(mustInstance(result.state, placed.id).exhausted).toBe(true);
  });
});

describe("a minion that engages the first player", () => {
  const engagements = (events: readonly GameEvent[], id: InstanceId): number =>
    events.filter((e) => e.type === "abilityResolved" && e.instanceId === id).length;

  it("engages the new first player when the token passes, answering that engagement once", () => {
    const placed = minionEngagedWith(start(), FOLLOWER.id, P1);
    const midRound = driveSession(startSession(placed.state), deps, [endTurn(P1)]);
    expect(mustInstance(midRound.session.state, placed.id).engagedWith).toBe(P1);
    expect(engagements(midRound.events, placed.id)).toBe(0);
    const nextRound = driveSession(midRound.session, deps, [endTurn(P2)]);
    expect(nextRound.session.state.firstPlayerId).toBe(P2);
    expect(mustInstance(nextRound.session.state, placed.id).engagedWith).toBe(P2);
    expect(mustPlayer(nextRound.session.state, P2).playArea).toContain(placed.id);
    expect(engagements(nextRound.events, placed.id)).toBe(1);
    const replayed = replay(nextRound.session.log, deps);
    if (!replayed.ok) throw new Error(replayed.error.message);
    expect(replayed.state).toEqual(nextRound.session.state);
  });

  it("revealed by the second player, it engages the first player alone", () => {
    // Each player's activation takes a boost card first, then player 1 reveals a blank and player 2 the follower.
    const state = start();
    const deckId = activeEncounterDeckId(state);
    const piles = state.encounterDecks[deckId]!;
    const follower = piles.deck.find((i) => mustInstance(state, i).cardId === FOLLOWER.id)!;
    const others = piles.deck.filter((i) => i !== follower);
    const stacked: GameState = {
      ...state,
      encounterDecks: {
        ...state.encounterDecks,
        [deckId]: { ...piles, deck: [...others.slice(0, 3), follower, ...others.slice(3)] },
      },
    };
    const run = driveSession(startSession(stacked), deps, [endTurn(P1), endTurn(P2)]);
    const revealed = run.events.find((e) => e.type === "encounterCardRevealed" && e.instanceId === follower);
    expect(revealed).toMatchObject({ playerId: P2 });
    // Engaged with player 1 on entering, then with player 2, who has the token by the next round.
    const moves = run.events.flatMap((e) =>
      e.type === "cardMoved" && e.instanceId === follower && e.to.kind === "playArea" ? [e.to.playerId] : [],
    );
    expect(moves).toEqual([P1, P2]);
    expect(engagements(run.events, follower)).toBe(2);
  });

  // By analogy with FFG on "Get Over Here!" and Garm ("momentarily engage Garm, during which Thor could draw 2 cards …
  // but Garm would immediately engage the first player again"): docs/phase7-wave4.md §4 item 26.
  it.each([
    ["an effect", CALL_ACTION],
    ["an 'each time' loop, which holds the responses", LOOP_ACTION],
  ])(
    "put into play engaged with the second player by %s, it engages them first, then the first player",
    (_, called) => {
      const caller = playerCardIntoPlay(start(), CALLER.id, P2);
      const stacked = onTopOfEncounterDeck(caller.state, FOLLOWER.id);
      const p2Turn = driveSession(startSession(stacked), deps, [endTurn(P1)]).session;
      const run = driveSession(p2Turn, deps, [
        { type: "useAbility", playerId: P2, cardInstanceId: caller.id, abilityId: called.ref.id, payment: [] },
      ]);
      const { state } = run.session;
      const follower = Object.values(state.instances).find((i) => i.cardId === FOLLOWER.id)!.instanceId;
      // Its own forced response draws a card for each player it engages, player 2 first.
      const drew = run.events.flatMap((e) => (e.type === "cardDrawn" ? [e.playerId] : []));
      expect(engagements(run.events, follower)).toBe(2);
      expect(drew).toEqual([P2, P1]);
      expect(state.firstPlayerId).toBe(P1);
      expect(mustInstance(state, follower).engagedWith).toBe(P1);
      expect(mustPlayer(state, P2).playArea).not.toContain(follower);
    },
  );

  // The minion has no response of its own here, so only the interrupts or the quickstrike keep it with player 2.
  it.each([
    ["an effect", CALL_ACTION],
    ["an 'each time' loop", LOOP_ACTION],
  ])("put in by %s, each player's interrupt and its quickstrike resolve in turn, once each", (_, called) => {
    const trace = (minion: CardId, support?: CardId): readonly string[] => {
      let state = playerCardIntoPlay(start(), CALLER.id, P2).state;
      if (support) for (const player of [P1, P2]) state = playerCardIntoPlay(state, support, player).state;
      const stacked = onTopOfEncounterDeck(state, minion);
      // In hero form, so quickstrike attacks.
      const session = driveSession(startSession(stacked), deps, [
        { type: "changeForm", playerId: P1 },
        endTurn(P1),
        { type: "changeForm", playerId: P2 },
      ]).session;
      const caller = Object.values(session.state.instances).find(
        (i) => i.cardId === CALLER.id && mustPlayer(session.state, P2).playArea.includes(i.instanceId),
      )!.instanceId;
      const run = driveSession(session, deps, [
        { type: "useAbility", playerId: P2, cardInstanceId: caller, abilityId: called.ref.id, payment: [] },
      ]);
      return run.events.flatMap((e) => {
        if (e.type === "cardMoved" && e.to.kind === "playArea") return [`engages ${e.to.playerId}`];
        if (e.type === "cardDrawn") return [`interrupt ${e.playerId}`];
        if (e.type === "attackResolved")
          return session.state.players
            .filter((p) => p.identity.instanceId === e.targetInstanceId)
            .map((p) => `attacks ${p.playerId}`);
        return [];
      });
    };
    expect(trace(QUIET.id, LOOKOUT.id)).toEqual(["engages p2", "interrupt p2", "engages p1", "interrupt p1"]);
    expect(trace(RUNNER.id)).toEqual(["engages p2", "attacks p2", "engages p1", "attacks p1"]);
  });
});

describe("§3.13 'First Player' abilities", () => {
  it("a First Player Action on an encounter card is the first player's alone", () => {
    const scheme = encounterCardInVillainArea(start(), BLOCKADE.id, 5);
    const use = (playerId: PlayerId, state: GameState) =>
      applyCommand(
        state,
        { type: "useAbility", playerId, cardInstanceId: scheme.id, abilityId: BLOCKADE_ACTION.ref.id, payment: [] },
        deps,
      );
    const byFirst = use(P1, scheme.state);
    expect(byFirst.ok).toBe(true);
    const p2Turn = driveSession(startSession(scheme.state), deps, [endTurn(P1)]).session.state;
    const byOther = use(P2, p2Turn);
    expect(byOther.ok).toBe(false);
    if (!byOther.ok) expect(byOther.error.message).toContain("first player");
  });

  it("a First Player Interrupt is offered to the first player, whoever revealed the card", () => {
    const ship = encounterCardInVillainArea(start(), COMMAND_SHIP.id);
    const asked: PlayerId[] = [];
    const pick = (state: GameState): readonly string[] => {
      const choice = state.pendingChoice;
      if (choice?.prompt.kind === "chooseTriggers") asked.push(choice.playerId);
      return defaultPick(state);
    };
    // p2's own dealt card is revealed by p2; the villain's two boost draws come off the top first.
    const stacked = onTopOfEncounterDeck(onTopOfEncounterDeck(ship.state, BLANK.id), BLANK.id);
    driveSession(startSession(stacked), deps, [endTurn(P1), endTurn(P2)], pick);
    expect(asked.length).toBeGreaterThan(0);
    expect(new Set(asked)).toEqual(new Set([P1]));
  });
});
