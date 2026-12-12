/**
 * The game record, folded from a real Core game's events. Real games rather
 * than crafted event lists, so attribution is checked against the sources the
 * engine actually names.
 */

import { describe, expect, test } from "vitest";
import {
  activeVillain,
  type Command,
  type EngineDeps,
  type GameEvent,
  type GameState,
  type InstanceId,
  type ResourcePool,
} from "@mc/engine";
import { FEATS_ACHIEVEMENTS } from "../progression/achievements-feats.js";
import { NO_MULTIPLAYER_FACTS, type GameRow } from "../progression/room-seats.js";
import { LocalEngineHost } from "./local-host.js";
import type { SessionConfig } from "./host.js";
import { emptyRecord, recordEvents, type GameRecord } from "./game-record.js";
import { summarizeGame } from "./game-summary.js";

const RHINO_SOLO: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "core-spider-man-justice" }],
  seed: 43523,
};

/** Starts a game with a record folded from every update, the way the host will fold it. */
async function recordedGame(config: SessionConfig) {
  const host = new LocalEngineHost();
  let record: GameRecord = emptyRecord();
  let state: GameState | null = null;
  host.subscribe((update) => {
    record = recordEvents(record, update.events, update.state);
    state = update.state;
  });
  await host.start(config);
  return {
    host,
    record: () => record,
    state: () => state!,
  };
}

describe("game record", () => {
  test("a passive table's loss is recorded to the round, with the last threat that ended it", async () => {
    const game = await recordedGame(RHINO_SOLO);
    for (let step = 0; step < 1500 && !game.state().outcome; step++) {
      const choice = game.state().pendingChoice;
      if (choice) {
        await game.host.dispatch({
          type: "resolveChoice",
          playerId: choice.playerId,
          choiceId: choice.choiceId,
          selectedOptionIds: choice.options.slice(0, choice.minSelections).map((option) => option.optionId),
        });
        continue;
      }
      const legal = await game.host.legalActions(game.state().players[0]!.playerId);
      if (legal.kind !== "turn") break;
      const end = legal.legal.find((entry) => entry.action.kind === "endTurn");
      if (!end) break;
      await game.host.dispatch(end.example);
    }

    const state = game.state();
    const record = game.record();
    expect(state.outcome).not.toBeNull();
    expect(record.round).toBe(state.round);
    expect(record.seats).toHaveLength(1);
    expect(record.threatPlaced).toBeGreaterThan(0);
    if (state.outcome!.reason === "mainSchemeCompleted") {
      expect(record.lastThreat).not.toBeNull();
      expect(record.lastThreat!.round).toBe(state.round);
    }
    // Rounds come back in order and never repeat.
    const rounds = record.rounds.map((entry) => entry.round);
    expect(rounds).toEqual([...new Set(rounds)].sort((a, b) => a - b));
  }, 120_000);

  test("a hero's basic attack on the villain counts toward that hero's seat", async () => {
    const game = await recordedGame(RHINO_SOLO);
    const settle = async () => {
      for (let step = 0; step < 10; step++) {
        const choice = game.state().pendingChoice;
        if (!choice) return;
        await game.host.dispatch({
          type: "resolveChoice",
          playerId: choice.playerId,
          choiceId: choice.choiceId,
          selectedOptionIds: choice.options.slice(0, choice.minSelections).map((option) => option.optionId),
        });
      }
    };
    await settle();
    const me = game.state().players[0]!.playerId;
    const actions = async () => {
      const legal = await game.host.legalActions(me);
      return legal.kind === "turn" ? legal.legal : [];
    };
    const flip = (await actions()).find((entry) => entry.action.kind === "changeForm");
    await game.host.dispatch(flip!.example);
    await settle();
    const attack = (await actions()).find((entry) => entry.action.kind === "basicAttack");
    expect(attack).toBeDefined();
    await game.host.dispatch(attack!.example);
    await settle();

    const record = game.record();
    const seat = record.seats.find((entry) => entry.playerId === me)!;
    expect(record.damageToVillain).toBeGreaterThan(0);
    expect(seat.damage).toBe(record.damageToEnemies);
    expect(record.lastVillainDamage).not.toBeNull();
  }, 60_000);
});

describe("game record: Overkill counts where the excess lands", () => {
  test("the spill comes back off the first target instead of counting twice", async () => {
    const game = await recordedGame(RHINO_SOLO);
    const state = game.state();
    const hero = state.players[0]!.identity.instanceId;
    const villain = activeVillain(state).instanceId;
    // A 5-damage hit on the villain whose last 2 spill over, and land on the hero as a stand-in for another enemy.
    const hit: GameEvent = { type: "damageDealt", targetInstanceId: villain, amount: 5, sourceInstanceId: hero };
    const spill: GameEvent = { type: "overkillSpilled", fromInstanceId: villain, toInstanceId: hero, amount: 2 };
    const record = recordEvents(emptyRecord(), [hit, spill], state);
    expect(record.damageToEnemies).toBe(3);
    expect(record.damageToVillain).toBe(3);
    expect(record.seats.find((seat) => seat.playerId === state.players[0]!.playerId)?.damage).toBe(3);
  });

  test("a hit with no spill still counts the full amount taken", async () => {
    const game = await recordedGame(RHINO_SOLO);
    const state = game.state();
    const hero = state.players[0]!.identity.instanceId;
    const hit: GameEvent = {
      type: "damageDealt",
      targetInstanceId: activeVillain(state).instanceId,
      amount: 2,
      sourceInstanceId: hero,
    };
    expect(recordEvents(emptyRecord(), [hit], state).damageToEnemies).toBe(2);
  });
});

describe("game record: main scheme swaps (issue #518)", () => {
  test("a swap is kept with the scheme it replaced and its round", async () => {
    const game = await recordedGame(RHINO_SOLO);
    const state = game.state();
    const scheme = state.mainScheme.instanceId;
    const swap: GameEvent = {
      type: "mainSchemeSwapped",
      outgoing: "old" as typeof scheme,
      incoming: scheme,
      cardIds: [state.mainScheme.cardId, state.mainScheme.cardId],
      playArea: null,
      threat: 3,
    };
    const record = recordEvents({ ...emptyRecord(), round: 3 }, [swap], state);
    expect(record.schemeSwaps).toEqual([
      { outgoing: "old", incoming: scheme, outgoingCardId: state.mainScheme.cardId, round: 3 },
    ]);
    expect(recordEvents(emptyRecord(), [], state).schemeSwaps).toBeUndefined();
  });
});

describe("game record: the phase the game ended in (#909)", () => {
  const over = (from: Extract<GameEvent, { type: "stepChanged" }>["from"]): GameEvent => ({
    type: "stepChanged",
    from,
    to: { phase: "gameOver", kind: "gameOver" },
  });

  test("the step change into game over keeps the phase it came from", async () => {
    const game = await recordedGame(RHINO_SOLO);
    const state = game.state();
    expect(game.record().lastPhase).toBeUndefined();
    const villain = over({ phase: "villain", kind: "placeThreat", placed: true });
    expect(recordEvents(emptyRecord(), [villain], state).lastPhase).toBe("villain");
    // The player phase's end steps, after the last turn has ended, are still the player phase.
    const discard = over({ phase: "player", kind: "endPhaseDiscard", remainingPlayerIds: [] });
    expect(recordEvents(emptyRecord(), [discard], state).lastPhase).toBe("player");
    expect(recordEvents(emptyRecord(), [over({ phase: "player", kind: "endPhaseDraw" })], state).lastPhase).toBe(
      "player",
    );
    // A step change that is not into game over records nothing, and a later command keeps the recorded phase.
    const toDraw: GameEvent = {
      type: "stepChanged",
      from: { phase: "player", kind: "endPhaseDiscard", remainingPlayerIds: [] },
      to: { phase: "player", kind: "endPhaseDraw" },
    };
    expect(recordEvents(emptyRecord(), [toDraw], state).lastPhase).toBeUndefined();
    expect(recordEvents({ ...emptyRecord(), lastPhase: "villain" }, [], state).lastPhase).toBe("villain");
  });
});

describe("game record: what each seat did with its cards", () => {
  test("a card played from hand is counted by its card id", async () => {
    const game = await recordedGame(RHINO_SOLO);
    for (let step = 0; step < 10 && game.state().pendingChoice; step++) {
      const choice = game.state().pendingChoice!;
      await game.host.dispatch({
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.choiceId,
        selectedOptionIds: choice.options.slice(0, choice.minSelections).map((option) => option.optionId),
      });
    }
    const me = game.state().players[0]!.playerId;
    const legal = await game.host.legalActions(me);
    const play = legal.kind === "turn" ? legal.legal.find((entry) => entry.action.kind === "playCard") : undefined;
    expect(play).toBeDefined();
    const instanceId = (play!.action as { readonly instanceId: string }).instanceId;
    const cardId = game.state().instances[instanceId]!.cardId;
    await game.host.dispatch(play!.example);
    const seat = game.record().seats.find((entry) => entry.playerId === me)!;
    expect(seat.plays?.[cardId]).toBe(1);
  }, 60_000);

  test("abilities count on the seat's own cards, not on encounter cards or played events", async () => {
    const game = await recordedGame(RHINO_SOLO);
    const state = game.state();
    const player = state.players[0]!;
    const hero = player.identity.instanceId;
    const event = player.deck.find((id) => state.cardPool[state.instances[id]!.cardId]?.type === "event");
    const villain = activeVillain(state).instanceId;
    const resolved = (instanceId: string): GameEvent => ({
      type: "abilityResolved",
      instanceId: instanceId as typeof hero,
      abilityId: "x" as never,
      controllerId: player.playerId,
    });
    const record = recordEvents(
      emptyRecord(),
      [resolved(hero), resolved(hero), resolved(villain), ...(event ? [resolved(event)] : [])],
      state,
    );
    expect(record.seats[0]!.activations).toEqual({ [state.instances[hero]!.cardId]: 2 });
  });

  test("with the ability registry, only abilities the player chose count, and a granted one counts for its granter", async () => {
    const game = await recordedGame(RHINO_SOLO);
    const state = game.state();
    const player = state.players[0]!;
    const hero = player.identity.instanceId;
    const support = player.deck.find((id) => state.cardPool[state.instances[id]!.cardId]?.type === "support")!;
    const deps = {
      abilities: {
        act: { trigger: { kind: "action" } },
        res: { trigger: { kind: "resource" } },
        choose: { trigger: { kind: "response" } },
        forced: { trigger: { kind: "interrupt", forced: true } },
        setup: { trigger: { kind: "setup" } },
      },
    } as unknown as EngineDeps;
    const resolved = (abilityId: string, extra: Partial<GameEvent> = {}): GameEvent =>
      ({ type: "abilityResolved", instanceId: hero, abilityId, controllerId: player.playerId, ...extra }) as GameEvent;
    const record = recordEvents(
      emptyRecord(),
      [
        resolved("act"),
        resolved("res"),
        resolved("choose"),
        resolved("forced"),
        resolved("setup"),
        resolved("keyword:temporary"),
        resolved("act", { grantedByInstanceId: support } as Partial<GameEvent>),
      ],
      state,
      deps,
    );
    expect(record.seats[0]!.activations).toEqual({
      [state.instances[hero]!.cardId]: 3,
      [state.instances[support]!.cardId]: 1,
    });
  });

  test("the seat's deck is kept as it stood when the record began", async () => {
    const game = await recordedGame(RHINO_SOLO);
    const player = game.state().players[0]!;
    const deck = game.record().seats[0]!.deck!;
    const inDeck = [...player.deck, ...player.hand].map((id) => game.state().instances[id]!.cardId);
    expect(new Set(deck)).toEqual(new Set(inDeck));
  });

  test("side schemes in play and defeated are counted by card; a scheme put into play counts too", async () => {
    const game = await recordedGame(RHINO_SOLO);
    const state = game.state();
    const side = Object.values(state.cardPool).find((card) => card.type === "side_scheme")!;
    const minion = Object.values(state.cardPool).find((card) => card.type === "minion")!;
    const me = state.players[0]!.playerId;
    const record = recordEvents(
      emptyRecord(),
      [
        { type: "encounterCardRevealed", instanceId: "a" as never, cardId: side.id, playerId: me },
        { type: "encounterCardRevealed", instanceId: "b" as never, cardId: minion.id, playerId: me },
        { type: "schemeDefeated", instanceId: "a" as never, cardId: side.id },
        {
          type: "cardMoved",
          instanceId: "c" as never,
          cardId: side.id,
          from: { kind: "encounterSetAside" },
          to: { kind: "villainArea" },
        },
      ],
      state,
    );
    expect(record.sideSchemesSeen).toEqual({ [side.id]: 2 });
    expect(record.sideSchemesDefeated).toEqual({ [side.id]: 1 });
    expect(record.sideSchemesInPlay).toEqual({ c: side.id });
    expect(recordEvents(emptyRecord(), [], state).sideSchemesSeen).toBeUndefined();
  });
});

describe("game record: a side scheme that comes back (Codex review on #530)", () => {
  test("revealed, defeated, shuffled back and revealed again: two appearances, one defeat", async () => {
    const game = await recordedGame(RHINO_SOLO);
    const state = game.state();
    const side = Object.values(state.cardPool).find((card) => card.type === "side_scheme")!;
    const me = state.players[0]!.playerId;
    const reveal: GameEvent = {
      type: "encounterCardRevealed",
      instanceId: "s" as never,
      cardId: side.id,
      playerId: me,
    };
    const enter: GameEvent = {
      type: "cardMoved",
      instanceId: "s" as never,
      cardId: side.id,
      from: { kind: "encounterDeck", deckId: "main" as never },
      to: { kind: "villainArea" },
    };
    const defeat: GameEvent = { type: "schemeDefeated", instanceId: "s" as never, cardId: side.id };
    const toDeck: GameEvent = {
      type: "cardMoved",
      instanceId: "s" as never,
      cardId: side.id,
      from: { kind: "encounterDiscard", deckId: "main" as never },
      to: { kind: "encounterDeck", deckId: "main" as never },
    };
    // One appearance reported twice (the reveal, then its move into play) still counts once.
    const record = recordEvents(emptyRecord(), [reveal, enter, defeat, toDeck, reveal, enter], state);
    expect(record.sideSchemesSeen).toEqual({ [side.id]: 2 });
    expect(record.sideSchemesDefeated).toEqual({ [side.id]: 1 });
  });
});

describe("game record: the stats screen's per-seat numbers (#529)", () => {
  async function table() {
    const game = await recordedGame(RHINO_SOLO);
    const state = game.state();
    const player = state.players[0]!;
    const typed = (type: string, owned: boolean) =>
      Object.values(state.instances).find(
        (instance) => state.cardPool[instance.cardId]?.type === type && (instance.ownerId !== null) === owned,
      )!;
    return {
      state,
      me: player.playerId,
      hero: player.identity.instanceId,
      villain: activeVillain(state).instanceId,
      ally: typed("ally", true),
      minion: typed("minion", false),
      support: typed("support", true),
    };
  }
  const hit = (target: string, amount: number, source: string | null): GameEvent => ({
    type: "damageDealt",
    targetInstanceId: target as never,
    amount,
    sourceInstanceId: source as never,
  });

  test("cards drawn are counted per seat", async () => {
    const { state, me } = await table();
    const drawn: GameEvent = { type: "cardDrawn", playerId: me, instanceId: "x" as never };
    expect(recordEvents(emptyRecord(), [drawn, drawn], state).seats[0]!.drawn).toBe(2);
  });

  describe("the cards each seat drew", () => {
    const twoSeats: SessionConfig = {
      scenarioId: "rhino",
      difficulty: "standard",
      players: [{ starterDeckId: "core-spider-man-justice" }, { starterDeckId: "core-black-panther-protection" }],
      seed: 43523,
    };
    const draw = (playerId: string, instanceId: string): GameEvent => ({
      type: "cardDrawn",
      playerId: playerId as never,
      instanceId: instanceId as never,
    });
    const ownedBy = (state: GameState, playerId: string) =>
      Object.values(state.instances).find(
        (instance) => instance.ownerId === playerId && state.cardPool[instance.cardId]?.type !== "hero_identity",
      )!;

    test("one card drawn twice is booked twice under its id", async () => {
      const { state, me } = await table();
      const card = ownedBy(state, me);
      const seat = recordEvents(emptyRecord(), [draw(me, card.instanceId), draw(me, card.instanceId)], state).seats[0]!;
      expect(seat.drawnCards).toEqual({ [card.cardId]: 2 });
      expect(seat.drawn).toBe(2);
    });

    test("draws on two seats in one batch stay apart", async () => {
      const game = await recordedGame(twoSeats);
      const state = game.state();
      const [a, b] = state.players.map((player) => player.playerId);
      const cardA = ownedBy(state, a!);
      const cardB = ownedBy(state, b!);
      const record = recordEvents(
        emptyRecord(),
        [draw(a!, cardA.instanceId), draw(b!, cardB.instanceId), draw(b!, cardB.instanceId)],
        state,
      );
      expect(record.seats[0]!.drawnCards).toEqual({ [cardA.cardId]: 1 });
      expect(record.seats[1]!.drawnCards).toEqual({ [cardB.cardId]: 2 });
      expect(record.seats.map((seat) => seat.drawn)).toEqual([1, 2]);
    });

    test("a card that flips after it is drawn is booked under its face at draw time", async () => {
      const { state, me } = await table();
      const card = ownedBy(state, me);
      const flip: GameEvent = {
        type: "cardFlippedToOtherFace",
        instanceId: card.instanceId,
        from: "front-face" as never,
        to: card.cardId,
        typeChanged: false,
      };
      const seat = recordEvents(emptyRecord(), [draw(me, card.instanceId), flip], state).seats[0]!;
      expect(seat.drawnCards).toEqual({ "front-face": 1 });
    });
  });

  test("resources by type, and the cards paid with: cards spent from hand and a resource ability in play", async () => {
    const { state, me, support } = await table();
    const [handCard, whenSpent] = state.players[0]!.hand as [InstanceId, InstanceId];
    const handCardId = state.instances[handCard]!.cardId;
    const whenSpentId = state.instances[whenSpent]!.cardId;
    const generated = (instanceId: InstanceId, mental: number): GameEvent => ({
      type: "resourcesGenerated",
      playerId: me,
      instanceId,
      abilityId: "res" as never,
      amount: mental,
      pool: { physical: 0, mental, energy: 0, wild: 0 },
    });
    // A payment from a prompt (an interrupt's, an effect's) logs the same event as a play's: no command is read.
    const committed: GameEvent = {
      type: "paymentCommitted",
      playerId: me,
      payingForInstanceId: null,
      fromHand: [
        {
          instanceId: handCard,
          cardId: handCardId,
          spenderId: me,
          resources: { physical: 0, mental: 0, energy: 0, wild: 2 },
        },
        {
          instanceId: whenSpent,
          cardId: whenSpentId,
          spenderId: me,
          resources: { physical: 1, mental: 0, energy: 0, wild: 0 },
        },
      ],
    };
    // `whenSpent`'s own "when you spend this card" ability generates 1 more: the card still counts once.
    const seat = recordEvents(
      emptyRecord(),
      [generated(support.instanceId, 1), generated(whenSpent, 1), committed],
      state,
    ).seats[0]!;
    expect(seat.paidWith).toEqual(
      handCardId === whenSpentId
        ? { [handCardId]: 2, [support.cardId]: 1 }
        : { [handCardId]: 1, [whenSpentId]: 1, [support.cardId]: 1 },
    );
    expect(seat.discardedToPay).toBe(2);
    expect(seat.resources).toEqual({ physical: 1, mental: 2, energy: 0, wild: 2 });
  });

  test("a seat's best turn is its own turn's damage and thwart, not another phase's", async () => {
    const { state, me, hero, villain } = await table();
    const removed = (amount: number): GameEvent => ({
      type: "threatRemoved",
      schemeInstanceId: state.mainScheme.instanceId,
      amount,
      sourceInstanceId: hero,
    });
    const record = recordEvents(
      emptyRecord(),
      [
        { type: "turnStarted", playerId: me },
        hit(villain, 3, hero),
        removed(1),
        { type: "turnEnded", playerId: me },
        // The villain phase: the hero's damage is the seat's (a retaliate), but no turn's.
        hit(villain, 5, hero),
        { type: "turnStarted", playerId: me },
        hit(villain, 1, hero),
        removed(2),
      ],
      state,
    );
    // The second turn is still going: it counts once it ends, or once the game ends during it.
    expect(record.seats[0]!.bestTurn).toEqual({ damage: 3, thwart: 1 });
    expect(record.turn).toEqual({ playerId: me, damage: 1, thwart: 2 });
    expect(record.seats[0]!.damage).toBe(9);
    const won = { ...state, outcome: { result: "win", reason: "villainDefeated" } } as GameState;
    expect(recordEvents(record, [], won).seats[0]!.bestTurn).toEqual({ damage: 3, thwart: 2 });
  });

  test("an Overkill spill dealt in a later command (after a defeat's interrupt window) still counts once", async () => {
    const { state, me, ally, minion, villain } = await table();
    const hitCommand = recordEvents(
      emptyRecord(),
      [{ type: "turnStarted", playerId: me }, hit(minion.instanceId, 5, ally.instanceId)],
      state,
    );
    const spilled = recordEvents(
      hitCommand,
      [
        { type: "overkillSpilled", fromInstanceId: minion.instanceId, toInstanceId: villain, amount: 2 },
        // Toughness on the villain stopped the spilled damage: nothing lands.
        { type: "turnEnded", playerId: me },
      ],
      state,
    );
    expect(spilled.seats[0]!.allyDamage).toEqual({ [ally.cardId]: 3 });
    expect(spilled.seats[0]!.damage).toBe(3);
    expect(spilled.seats[0]!.bestTurn).toEqual({ damage: 3, thwart: 0 });
    expect(spilled.damageToEnemies).toBe(3);
    expect(spilled.lastHits).toBeUndefined();
  });

  test("an enemy's Overkill through a defending ally counts on the identity, once, across commands", async () => {
    const { state, ally, villain, hero } = await table();
    const villainCardId = state.instances[villain]!.cardId;
    const first = recordEvents(emptyRecord(), [hit(ally.instanceId, 6, villain)], state);
    const record = recordEvents(
      first,
      [
        { type: "overkillSpilled", fromInstanceId: ally.instanceId, toInstanceId: hero, amount: 4 },
        hit(hero, 4, villain),
      ],
      state,
    );
    expect(record.hurtBy).toEqual({ [villainCardId]: 6 });
  });

  test("a hit names its source's card as it was then, though the card flips later in the command", async () => {
    const { state, hero, villain } = await table();
    const villainCardId = state.instances[villain]!.cardId;
    const record = recordEvents(
      emptyRecord(),
      [
        hit(hero, 2, villain),
        hit(villain, 1, hero),
        {
          type: "cardFlippedToOtherFace",
          instanceId: villain,
          from: "other-face" as never,
          to: villainCardId,
          typeChanged: false,
        },
        hit(hero, 1, villain),
      ],
      state,
    );
    expect(record.hurtBy).toEqual({ "other-face": 2, [villainCardId]: 1 });
    expect(record.lastVillainDamage?.sourceCardId).toBe(state.instances[hero]!.cardId);
  });

  test("a resource ability whose own cost was not paid generated nothing: its resources come off (#1235)", async () => {
    const { state, me, support } = await table();
    const pool = { physical: 0, mental: 0, energy: 0, wild: 1 };
    const events: GameEvent[] = [
      {
        type: "resourcesGenerated",
        playerId: me,
        instanceId: support.instanceId,
        abilityId: "grim" as never,
        amount: 1,
        pool,
      },
      {
        type: "resourceCostNotPaid",
        playerId: me,
        instanceId: support.instanceId,
        abilityId: "grim" as never,
        lost: pool,
        payingForInstanceId: null,
        stillCovered: false,
        spentFromHand: false,
      },
    ];
    const seat = recordEvents(emptyRecord(), events, state).seats[0]!;
    expect(seat.resources).toEqual({ physical: 0, mental: 0, energy: 0, wild: 0 });
    // The card in play whose ability failed did not pay (#1235).
    expect(seat.paidWith?.[support.cardId]).toBeUndefined();
  });

  test("a card spent from hand whose own ability failed still counts as paying with it (#1235)", async () => {
    const { state, me, support } = await table();
    const pool = { physical: 0, mental: 0, energy: 1, wild: 0 };
    const events: GameEvent[] = [
      {
        type: "resourcesGenerated",
        playerId: me,
        instanceId: support.instanceId,
        abilityId: "siphon" as never,
        amount: 1,
        pool,
      },
      {
        type: "resourceCostNotPaid",
        playerId: me,
        instanceId: support.instanceId,
        abilityId: "siphon" as never,
        lost: pool,
        payingForInstanceId: null,
        stillCovered: true,
        spentFromHand: true,
      },
      {
        type: "paymentCommitted",
        playerId: me,
        payingForInstanceId: null,
        fromHand: [{ instanceId: support.instanceId, cardId: support.cardId, spenderId: me, resources: pool }],
      } as GameEvent,
    ];
    const seat = recordEvents(emptyRecord(), events, state).seats[0]!;
    expect(seat.paidWith).toEqual({ [support.cardId]: 1 });
    expect(seat.resources).toEqual(pool);
  });

  test("a counter spent as if it were a resource pays, but adds no resources", async () => {
    const { state, me, support } = await table();
    const deps = {
      abilities: { asIf: { trigger: { kind: "resource", spentAsIfResource: true } } },
    } as unknown as EngineDeps;
    const spent: GameEvent = {
      type: "resourcesGenerated",
      playerId: me,
      instanceId: support.instanceId,
      abilityId: "asIf" as never,
      amount: 1,
      pool: { physical: 1, mental: 0, energy: 0, wild: 0 },
    };
    const seat = recordEvents(emptyRecord(), [spent], state, deps).seats[0]!;
    expect(seat.paidWith).toEqual({ [support.cardId]: 1 });
    expect(seat.resources).toBeUndefined();
  });

  test("an ally's damage to enemies is its own, and an Overkill excess counts where it lands", async () => {
    const { state, ally, minion, villain } = await table();
    const record = recordEvents(
      emptyRecord(),
      [
        hit(minion.instanceId, 5, ally.instanceId),
        { type: "overkillSpilled", fromInstanceId: minion.instanceId, toInstanceId: villain, amount: 2 },
        hit(villain, 2, ally.instanceId),
      ],
      state,
    );
    expect(record.seats[0]!.allyDamage).toEqual({ [ally.cardId]: 5 });
    expect(record.damageToEnemies).toBe(5);
  });

  test("an ally's defenses count, and so does its defeat by the attack it defended, but not a later one", async () => {
    const { state, me, ally, villain } = await table();
    const declared: GameEvent = {
      type: "defenderDeclared",
      attackInstanceId: villain,
      defenderInstanceId: ally.instanceId,
      playerId: me,
    };
    const resolved: GameEvent = {
      type: "attackResolved",
      enemyInstanceId: villain,
      targetInstanceId: ally.instanceId,
      baseAtk: 3,
      boostIcons: 0,
      defenseReduction: 0,
      damageDealt: 3,
    };
    const defeated: GameEvent = { type: "characterDefeated", instanceId: ally.instanceId, cardId: ally.cardId };
    const activated: GameEvent = {
      type: "enemyActivated",
      enemyInstanceId: villain,
      activation: "attack",
      playerId: me,
    };
    // Defended, hit by the attack and defeated by it.
    const died = recordEvents(emptyRecord(), [declared, resolved, hit(ally.instanceId, 3, villain), defeated], state);
    expect(died.seats[0]!.allyBlocks).toEqual({ [ally.cardId]: 1 });
    expect(died.seats[0]!.allyDiedBlocking).toEqual({ [ally.cardId]: 1 });
    expect(died.allyDefending).toBeUndefined();
    // Defended across commands (a choice between), survived, then defeated after the next attack began.
    const first = recordEvents(emptyRecord(), [declared], state);
    expect(first.allyDefending?.[villain]).toBeDefined();
    const survived = recordEvents(first, [resolved, hit(ally.instanceId, 1, villain), activated, defeated], state);
    expect(survived.seats[0]!.allyBlocks).toEqual({ [ally.cardId]: 1 });
    expect(survived.seats[0]!.allyDiedBlocking).toBeUndefined();
    // An attack that never resolved (canceled) is over once an encounter card is revealed.
    const reveal: GameEvent = {
      type: "encounterCardRevealed",
      instanceId: "e" as never,
      cardId: "x" as never,
      playerId: me,
    };
    const canceled = recordEvents(first, [reveal, defeated], state);
    expect(canceled.allyDefending).toBeUndefined();
    expect(canceled.seats[0]!.allyDiedBlocking).toBeUndefined();
  });
});

describe("game record: the encounter side (#529)", () => {
  test("encounter cards revealed are counted by card id", async () => {
    const game = await recordedGame(RHINO_SOLO);
    const state = game.state();
    const minion = Object.values(state.instances).find(
      (instance) => state.cardPool[instance.cardId]?.type === "minion",
    )!;
    const reveal: GameEvent = {
      type: "encounterCardRevealed",
      instanceId: minion.instanceId,
      cardId: minion.cardId,
      playerId: state.players[0]!.playerId,
    };
    expect(recordEvents(emptyRecord(), [reveal, reveal], state).encounterRevealed).toEqual({ [minion.cardId]: 2 });
  });

  test("damage to the heroes and their allies is counted by the encounter card that dealt it", async () => {
    const game = await recordedGame(RHINO_SOLO);
    const state = game.state();
    const hero = state.players[0]!.identity.instanceId;
    const villain = activeVillain(state);
    const ally = Object.values(state.instances).find((instance) => state.cardPool[instance.cardId]?.type === "ally")!;
    const hurt = (target: string, amount: number, source: string | null): GameEvent => ({
      type: "damageDealt",
      targetInstanceId: target as never,
      amount,
      sourceInstanceId: source as never,
    });
    const record = recordEvents(
      emptyRecord(),
      [
        hurt(hero, 3, villain.instanceId),
        hurt(ally.instanceId, 2, villain.instanceId),
        // A player card (consequential damage) and a hit with no source are no encounter card's.
        hurt(ally.instanceId, 1, ally.instanceId),
        hurt(hero, 1, null),
      ],
      state,
    );
    expect(record.hurtBy).toEqual({ [villain.cardId]: 5 });
  });
});

describe("game record: the engine's own payment log (Codex review on #530)", () => {
  test("a card played from hand with cards spent from hand counts them for the seat, as the engine priced them", async () => {
    const game = await recordedGame(RHINO_SOLO);
    for (let step = 0; step < 10 && game.state().pendingChoice; step++) {
      const choice = game.state().pendingChoice!;
      await game.host.dispatch({
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.choiceId,
        selectedOptionIds: choice.options.slice(0, choice.minSelections).map((option) => option.optionId),
      });
    }
    const me = game.state().players[0]!.playerId;
    const legal = await game.host.legalActions(me);
    const paid = (legal.kind === "turn" ? legal.legal : []).find(
      (entry) => entry.example.type === "playCard" && entry.example.payment.some((payment) => "fromHand" in payment),
    );
    expect(paid).toBeDefined();
    const example = paid!.example as Extract<Command, { type: "playCard" }>;
    const spent = example.payment.flatMap((payment) => ("fromHand" in payment ? [payment.fromHand] : []));
    const cardIds = spent.map((id) => game.state().instances[id]!.cardId);
    await game.host.dispatch(example);
    const seat = game.record().seats.find((entry) => entry.playerId === me)!;
    expect(seat.discardedToPay).toBe(spent.length);
    for (const cardId of cardIds) expect(seat.paidWith?.[cardId]).toBeGreaterThan(0);
    const total = (pool: ResourcePool | undefined) =>
      pool ? pool.physical + pool.mental + pool.energy + pool.wild : 0;
    expect(total(seat.resources)).toBeGreaterThan(0);
  }, 60_000);
});

describe("game record: a play abandoned for an unpaid cost (#1235)", () => {
  async function table() {
    const game = await recordedGame(RHINO_SOLO);
    const state = game.state();
    const player = state.players[0]!;
    const owned = Object.values(state.instances).filter((instance) => instance.ownerId === player.playerId);
    // An ally, picked by card type so `alliesPlayed` is really exercised, and a card the deck has two copies of.
    const ally = owned.find((instance) => state.cardPool[instance.cardId]?.type === "ally");
    const twin = owned.find((a) => owned.filter((b) => b.cardId === a.cardId).length >= 2);
    if (!ally || !twin) throw new Error("the starter deck needs an ally and a card with two copies");
    const [first, second] = owned.filter((instance) => instance.cardId === twin.cardId).map((i) => i.instanceId);
    const played = (instanceId: InstanceId): GameEvent => ({
      type: "cardPlayed",
      playerId: player.playerId,
      instanceId,
      cardId: state.instances[instanceId]!.cardId,
      resourcesPaid: 0,
      paid: { physical: 0, mental: 0, energy: 0, wild: 0 },
    });
    const abandoned = (instanceId: InstanceId): GameEvent => ({
      type: "playCostNotPaid",
      instanceId,
      playerId: player.playerId,
    });
    const seatOf = (record: GameRecord) => record.seats.find((seat) => seat.playerId === player.playerId)!;
    return { game, ally, twin: twin.cardId, first: first!, second: second!, state, played, abandoned, seatOf };
  }

  test("an abandoned ally comes back off cardsPlayed, alliesPlayed and plays in a later command", async () => {
    const t = await table();
    const cardId = t.ally.cardId as string;
    const before = t.seatOf(t.game.record());
    const attempted = recordEvents(t.game.record(), [t.played(t.ally.instanceId)], t.state);
    expect(t.seatOf(attempted).alliesPlayed).toBe((before.alliesPlayed ?? 0) + 1);
    const after = t.seatOf(recordEvents(attempted, [t.abandoned(t.ally.instanceId)], t.state));
    expect(after.cardsPlayed).toBe(before.cardsPlayed);
    expect(after.alliesPlayed ?? 0).toBe(before.alliesPlayed ?? 0);
    expect(after.teamUpsPlayed ?? 0).toBe(before.teamUpsPlayed ?? 0);
    expect(after.plays?.[cardId]).toBe(before.plays?.[cardId]);
  });

  test("two copies played and one abandoned: one play stays counted, its key kept", async () => {
    const t = await table();
    const cardId = t.twin as string;
    const before = t.seatOf(t.game.record());
    const both = recordEvents(t.game.record(), [t.played(t.first), t.played(t.second)], t.state);
    expect(t.seatOf(both).plays?.[cardId]).toBe((before.plays?.[cardId] ?? 0) + 2);
    const after = t.seatOf(recordEvents(both, [t.abandoned(t.second)], t.state));
    expect(after.plays?.[cardId]).toBe((before.plays?.[cardId] ?? 0) + 1);
    expect(after.cardsPlayed).toBe(before.cardsPlayed + 1);
  });
});

describe("game record: a card's failed resource use after a successful one (#1290 review, Codex)", () => {
  // The engine logs a use's `resourcesGenerated` when it pays (`payPayment`), before the payment's ledger finds the
  // use's own cost unpaid and logs `resourceCostNotPaid`; the ledger defers only its trigger announcements. So the
  // failed use's resources were counted and come back off, and the card's earlier, paid use stays counted.
  const TESTING = import.meta.glob("../../../engine/src/testing/{wave3,abilities,fixtures,drive,scenario}.ts");
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const load = async (name: string): Promise<any> =>
    Object.entries(TESTING).find(([path]) => path.endsWith(`/${name}.ts`))![1]();

  test("two payments with one Grim-like support: the first paid counts, the second (its damage prevented) does not", async () => {
    const [wave3, abilities, fixtures, drive, scenario] = await Promise.all(
      ["wave3", "abilities", "fixtures", "drive", "scenario"].map(load),
    );
    /** "Resource: Exhaust this card and take 1 damage → generate a [wild]." */
    const grimAbility = abilities.stubAbility("record-grim.resource", {
      trigger: { kind: "resource" },
      cost: { exhaustSelf: true, damageSelf: 1 },
      generates: { kind: "amount", resource: "wild", amount: { kind: "const", value: 1 } },
      effects: [],
    });
    const grim = fixtures.stubSupport({ id: "record-grim", cost: 0, abilities: [grimAbility.ref] });
    /** "Forced Interrupt: When your identity would take damage, prevent it." */
    const wallAbility = abilities.stubAbility("record-wall.interrupt", {
      trigger: {
        kind: "interrupt",
        forced: true,
        on: { on: "dealDamage", targetIs: { categories: ["identity"], controller: "you" } },
      },
      effects: [{ kind: "preventDamage" }],
    });
    const wall = fixtures.stubSupport({ id: "record-wall", cost: 0, abilities: [wallAbility.ref] });
    const ally = fixtures.stubAlly({ id: "record-ally", cost: 1, atk: 1, thw: 1, hp: 2 });
    const deps: EngineDeps = abilities.depsOf(grimAbility, wallAbility);
    const cards = [grim, wall, ally];
    const P1 = wave3.P1;

    let state: GameState = wave3.gameAtFirstTurn({ cards, deps, deck: [...cards.map((c) => c.id), ally.id] });
    const support = wave3.playerCardIntoPlay(state, grim.id);
    const allies = scenario.giveCards(support.state, P1, ally.id, ally.id);
    state = allies.state;
    const play = (card: InstanceId): Command => ({
      type: "playCard",
      playerId: P1,
      cardInstanceId: card,
      payment: [{ ability: { instanceId: support.id, abilityId: grimAbility.ref.id } }],
      attachToInstanceId: null,
    });
    const first = drive.runCommandsPicking(state, deps, scenario.defaultPick, play(allies.ids[0]));
    // Ready the support again and bring in the Wall: the second use's damage is prevented, so its cost is unpaid.
    const readied: GameState = {
      ...first.state,
      instances: {
        ...first.state.instances,
        [support.id]: { ...first.state.instances[support.id]!, exhausted: false },
      },
    };
    const walled = wave3.playerCardIntoPlay(readied, wall.id);
    const second = drive.runCommandsPicking(walled.state, deps, scenario.defaultPick, play(allies.ids[1]));
    const events: GameEvent[] = [...first.events, ...second.events];
    const types = second.events.map((e: GameEvent) => e.type);
    expect(types.indexOf("resourcesGenerated")).toBeGreaterThanOrEqual(0);
    expect(types.indexOf("resourcesGenerated")).toBeLessThan(types.indexOf("resourceCostNotPaid"));
    expect(types).toContain("playCostNotPaid");

    const seat = recordEvents(emptyRecord(), events, second.state, deps).seats[0]!;
    expect(seat.paidWith).toEqual({ [grim.id]: 1 });
    expect(seat.resources).toEqual({ physical: 0, mental: 0, energy: 0, wild: 1 });
  });
});

/** `state` with its first player's identity showing another face, as a state after a form change has it. */
const inForm = (
  state: GameState,
  to: { readonly form: "hero" | "alterEgo"; readonly heroFormIndex: number | null },
): GameState => ({
  ...state,
  players: state.players.map((player, seat) =>
    seat === 0 ? { ...player, identity: { ...player.identity, ...to } } : player,
  ),
});

describe("game record: damage and thwart by card, and what plays saved (#1424)", () => {
  async function table() {
    const game = await recordedGame(RHINO_SOLO);
    const started = game.state();
    // In hero form; the game starts in alter-ego form.
    const state = inForm(started, { form: "hero", heroFormIndex: 0 });
    const player = state.players[0]!;
    const owned = (type: string) =>
      Object.values(state.instances).find(
        (instance) => instance.ownerId === player.playerId && state.cardPool[instance.cardId]?.type === type,
      )!;
    const minion = Object.values(state.instances).find(
      (instance) => state.cardPool[instance.cardId]?.type === "minion" && instance.ownerId === null,
    )!;
    const scheme = Object.values(state.instances).find(
      (instance) => state.cardPool[instance.cardId]?.type === "main_scheme",
    )!;
    return {
      state,
      me: player.playerId,
      hero: player.identity.instanceId,
      heroCardId: state.instances[player.identity.instanceId]!.cardId as string,
      villain: activeVillain(state).instanceId,
      event: owned("event"),
      ally: owned("ally"),
      minion,
      scheme,
    };
  }
  const hit = (target: string, amount: number, source: string | null): GameEvent => ({
    type: "damageDealt",
    targetInstanceId: target as never,
    amount,
    sourceInstanceId: source as never,
  });

  test("damage to enemies is booked under the card that dealt it, whatever its type", async () => {
    const t = await table();
    const seat = recordEvents(
      emptyRecord(),
      [
        hit(t.villain, 3, t.hero),
        hit(t.villain, 4, t.event.instanceId),
        hit(t.minion.instanceId, 2, t.ally.instanceId),
        // Damage to a player character is no damage dealt to an enemy.
        hit(t.hero, 5, t.villain),
      ],
      t.state,
    ).seats[0]!;
    expect(seat.damageBy).toEqual({ [t.heroCardId]: 3, [t.event.cardId]: 4, [t.ally.cardId]: 2 });
    expect(seat.damage).toBe(9);
  });

  test("an Overkill excess comes back off the card whose hit spilled it, as off the seat's damage", async () => {
    const t = await table();
    const seat = recordEvents(
      emptyRecord(),
      [
        hit(t.minion.instanceId, 5, t.event.instanceId),
        { type: "overkillSpilled", fromInstanceId: t.minion.instanceId, toInstanceId: t.villain, amount: 2 },
        hit(t.villain, 2, t.event.instanceId),
      ],
      t.state,
    ).seats[0]!;
    expect(seat.damageBy).toEqual({ [t.event.cardId]: 5 });
    expect(seat.damage).toBe(5);
  });

  test("threat removed is booked under the card that removed it", async () => {
    const t = await table();
    const removed = (amount: number, source: string | null): GameEvent => ({
      type: "threatRemoved",
      schemeInstanceId: t.scheme.instanceId,
      amount,
      sourceInstanceId: source as never,
    });
    const seat = recordEvents(
      emptyRecord(),
      [removed(2, t.event.instanceId), removed(1, t.hero), removed(3, null)],
      t.state,
    ).seats[0]!;
    expect(seat.thwartBy).toEqual({ [t.event.cardId]: 2, [t.heroCardId]: 1 });
  });

  test("a card it came through that no state knows falls back to the source, for damage and for threat", async () => {
    const t = await table();
    const viaInstanceId = "gone" as InstanceId;
    const record = recordEvents(
      emptyRecord(),
      [
        { ...hit(t.villain, 3, t.hero), viaInstanceId } as GameEvent,
        {
          type: "threatRemoved",
          schemeInstanceId: t.scheme.instanceId,
          amount: 2,
          sourceInstanceId: t.hero,
          viaInstanceId,
        },
      ],
      t.state,
    );
    expect(record.seats[0]!.damageBy).toEqual({ [t.heroCardId]: 3 });
    expect(record.seats[0]!.thwartBy).toEqual({ [t.heroCardId]: 2 });
    expect(record.lastVillainDamage?.sourceCardId).toBe(t.heroCardId);
  });

  test("the villain's last damage names the event whose attack it was, and the hero attacking as its source", async () => {
    const t = await table();
    const record = recordEvents(
      emptyRecord(),
      [{ ...hit(t.villain, 8, t.hero), viaInstanceId: t.event.instanceId } as GameEvent],
      t.state,
    );
    expect(record.lastVillainDamage).toMatchObject({ sourceInstanceId: t.hero, sourceCardId: t.event.cardId });
    const won: GameState = { ...t.state, outcome: { result: "win", reason: "villainDefeated" } };
    const summary = summarizeGame(won, record)!;
    expect(summary.finalBlowCardId).toBe(t.event.cardId);
    expect(summary.finalBlowBy).toBe(t.heroCardId);
  });

  test("an event that makes an ally land the last hit: the event is credited, and the ally dealt it (PR #1448 review)", async () => {
    const t = await table();
    const won: GameState = { ...t.state, outcome: { result: "win", reason: "villainDefeated" } };
    const giantSlayer = FEATS_ACHIEVEMENTS.find((one) => one.id === "feat-ally-final-blow")!;
    const finishedBy = (source: InstanceId) => {
      const last = { ...hit(t.villain, 3, source), viaInstanceId: t.event.instanceId } as GameEvent;
      // The ally has fought before, so that it is not the damage alone that tells who finished the villain.
      const summary = summarizeGame(
        won,
        recordEvents(emptyRecord(), [hit(t.villain, 1, t.ally.instanceId), last], won),
      )!;
      const row = { won: true, summary, mySeats: [t.me], mySeatIndexes: [0] } as unknown as GameRow;
      return { summary, slain: giantSlayer.measure({ ...NO_MULTIPLAYER_FACTS, rows: [row] })!.current };
    };
    const byAlly = finishedBy(t.ally.instanceId);
    expect(byAlly.summary.finalBlowCardId).toBe(t.event.cardId);
    expect(byAlly.slain).toBe(1);
    expect(finishedBy(t.hero).slain).toBe(0);
  });

  describe("an identity's damage is kept by the face that dealt it", () => {
    const HERO = { form: "hero", heroFormIndex: 0 } as const;
    const ALTER_EGO = { form: "alterEgo", heroFormIndex: null } as const;
    const change = (t: Awaited<ReturnType<typeof table>>, to: "hero" | "alterEgo"): GameEvent => ({
      type: "formChanged",
      playerId: t.me,
      to,
    });

    test("an alter-ego ability's damage, a form change, then the hero's attack: two entries", async () => {
      const t = await table();
      const ability = recordEvents(emptyRecord(), [hit(t.villain, 1, t.hero)], inForm(t.state, ALTER_EGO));
      const flipped = recordEvents(ability, [change(t, "hero")], inForm(t.state, HERO));
      const attacked = recordEvents(flipped, [hit(t.villain, 2, t.hero)], inForm(t.state, HERO));
      const both = { [`${t.heroCardId}#alterEgo`]: 1, [t.heroCardId]: 2 };
      expect(attacked.seats[0]!.damageBy).toEqual(both);
      expect(attacked.seats[0]!.damage).toBe(3);
      // The final blow names a card, not a face.
      expect(attacked.lastVillainDamage?.sourceCardId).toBe(t.heroCardId);

      // The same events in one command, whose state has only the last form: the same entries.
      const once = recordEvents(
        emptyRecord(),
        [hit(t.villain, 1, t.hero), change(t, "hero"), hit(t.villain, 2, t.hero)],
        inForm(t.state, HERO),
      );
      expect(once.seats[0]!.damageBy).toEqual(both);
    });

    test("there and back within one command: each hit is under the face up at it, threat too", async () => {
      const t = await table();
      const thwarted: GameEvent = {
        type: "threatRemoved",
        schemeInstanceId: t.scheme.instanceId,
        amount: 4,
        sourceInstanceId: t.hero,
      };
      const seat = recordEvents(
        emptyRecord(),
        [hit(t.villain, 3, t.hero), change(t, "alterEgo"), hit(t.villain, 1, t.hero), thwarted, change(t, "hero")],
        inForm(t.state, HERO),
      ).seats[0]!;
      expect(seat.damageBy).toEqual({ [t.heroCardId]: 3, [`${t.heroCardId}#alterEgo`]: 1 });
      expect(seat.thwartBy).toEqual({ [`${t.heroCardId}#alterEgo`]: 4 });
    });

    test("an Overkill excess comes off the face that hit, though the form changed before it spilled", async () => {
      const t = await table();
      const struck = recordEvents(emptyRecord(), [hit(t.minion.instanceId, 5, t.hero)], inForm(t.state, ALTER_EGO));
      const seat = recordEvents(
        struck,
        [
          change(t, "hero"),
          { type: "overkillSpilled", fromInstanceId: t.minion.instanceId, toInstanceId: t.villain, amount: 2 },
        ],
        inForm(t.state, HERO),
      ).seats[0]!;
      expect(seat.damageBy).toEqual({ [`${t.heroCardId}#alterEgo`]: 3 });
    });

    test("a foldable identity's hero forms are told apart by the faces its change names", async () => {
      const t = await table();
      const toForm = (from: number | null, index: number | null): GameEvent => ({
        type: "formChanged",
        playerId: t.me,
        to: index === null ? "alterEgo" : "hero",
        fromHeroFormIndex: from,
        heroFormIndex: index,
      });
      const seat = recordEvents(
        emptyRecord(),
        [
          hit(t.villain, 1, t.hero),
          toForm(1, 0),
          hit(t.villain, 2, t.hero),
          toForm(0, null),
          hit(t.villain, 4, t.hero),
          toForm(null, 1),
          hit(t.villain, 8, t.hero),
          toForm(1, 0),
        ],
        inForm(t.state, HERO),
      ).seats[0]!;
      expect(seat.damageBy).toEqual({
        [`${t.heroCardId}#hero1`]: 9,
        [t.heroCardId]: 2,
        [`${t.heroCardId}#alterEgo`]: 4,
      });
    });

    test("a progressing identity swapped mid-command keeps its damage under the version that dealt it", async () => {
      const t = await table();
      const seat = recordEvents(
        emptyRecord(),
        [
          hit(t.villain, 1, t.hero),
          {
            type: "identitySwapped",
            playerId: t.me,
            instanceId: t.hero,
            fromCardId: "first-version" as never,
            toCardId: t.heroCardId as never,
          },
          hit(t.villain, 2, t.hero),
        ],
        t.state,
      ).seats[0]!;
      expect(seat.damageBy).toEqual({ "first-version": 1, [t.heroCardId]: 2 });
    });

    test("the engine's own form changes: a game folded command by command equals one folded at once, as a replay may", async () => {
      const driver = import.meta.glob("../../../cards/src/testing/qa-bench.ts");
      /* eslint-disable @typescript-eslint/no-explicit-any */
      const qa: any = await Object.values(driver)[0]!();
      let state: GameState = qa.rhino(1, "ant-leadership");
      /* eslint-enable @typescript-eslint/no-explicit-any */
      const { playerId, identity } = state.players[0]!;
      const villain = state.activeVillainId as InstanceId;
      const cardId = identity.cardId as string;
      const commands: { events: GameEvent[]; state: GameState }[] = [{ events: [], state }];
      const changeTo = (to: unknown): void => {
        // Each change is a new round's, as far as the once-per-round limit goes.
        const rested = {
          ...state,
          players: state.players.map((p) => ({ ...p, identity: { ...p.identity, changedFormThisRound: false } })),
        };
        const done = qa.drive(rested, { type: "changeForm", playerId, to }, {});
        expect(done.accepted).toBe(true);
        expect(done.events.some((e: GameEvent) => e.type === "formChanged")).toBe(true);
        state = done.state;
        // A hit by the identity after the change, in the same command.
        commands.push({ events: [...done.events, hit(villain, 1, identity.instanceId)], state });
      };
      changeTo({ heroForm: 1 });
      changeTo("alterEgo");
      changeTo({ heroForm: 0 });
      const live = commands.reduce((record, step) => recordEvents(record, step.events, step.state), emptyRecord());
      const atOnce = recordEvents(
        emptyRecord(),
        commands.flatMap((step) => step.events),
        state,
      );
      const mine = (record: GameRecord) =>
        Object.fromEntries(
          Object.entries(record.seats[0]!.damageBy ?? {}).filter(([key]) => key.split("#")[0] === cardId),
        );
      expect(mine(live)).toEqual({ [`${cardId}#hero1`]: 1, [`${cardId}#alterEgo`]: 1, [cardId]: 1 });
      expect(mine(atOnce)).toEqual(mine(live));
    });
  });

  describe("played on real cards: an (attack) or (thwart) card is credited, not the identity using it", () => {
    const BENCH = import.meta.glob("../../../cards/src/testing/qa-bench.ts");
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const bench = async (): Promise<any> => Object.values(BENCH)[0]!();
    const costOf = (state: GameState, code: string): number => {
      const card = Object.values(state.cardPool).find((entry) => (entry.id as string) === code) as any;
      return typeof card?.cost === "number" ? card.cost : 0;
    };

    test("Swinging Web Kick (01005) books its 8 damage under 01005", async () => {
      const qa = await bench();
      const given = qa.conjure(qa.rhino(), "01005");
      const villain = given.state.activeVillainId as InstanceId;
      const done = qa.playOut(given.state, given.id, costOf(given.state, "01005"), { target: villain });
      expect(done.accepted).toBe(true);
      const dealt = done.events.filter((e: GameEvent) => e.type === "damageDealt" && e.targetInstanceId === villain);
      expect(dealt).toHaveLength(1);
      // The engine names the attacking identity as the source and the event as the card it came through.
      expect(dealt[0].viaInstanceId).toBe(given.id);
      const seat = recordEvents(emptyRecord(), done.events, done.state, qa.DEPS).seats[0]!;
      expect(seat.damageBy).toEqual({ "01005": 8 });
      expect(recordEvents(emptyRecord(), done.events, done.state, qa.DEPS).lastVillainDamage?.sourceCardId).toBe(
        "01005",
      );
    });

    test("For Justice! (01060) books the threat its thwart removes under 01060", async () => {
      const qa = await bench();
      const given = qa.conjure(qa.rhino(), "01060");
      const scheme = given.state.mainScheme.instanceId as InstanceId;
      const done = qa.playOut(given.state, given.id, costOf(given.state, "01060"), { target: scheme });
      expect(done.accepted).toBe(true);
      const removed = done.events.filter((e: GameEvent) => e.type === "threatRemoved");
      expect(removed.length).toBeGreaterThan(0);
      const seat = recordEvents(emptyRecord(), done.events, done.state, qa.DEPS).seats[0]!;
      const total = removed.reduce((sum: number, e: any) => sum + e.amount, 0);
      expect(seat.thwartBy).toEqual({ "01060": total });
    });

    test("Powered Gauntlets (01038), an upgrade's (attack) ability, books its damage under 01038", async () => {
      const qa = await bench();
      const placed = qa.intoPlay(qa.rhino(), "01038");
      const villain = placed.state.activeVillainId as InstanceId;
      const done = qa.drive(
        placed.state,
        {
          type: "useAbility",
          playerId: placed.state.players[0].playerId,
          cardInstanceId: placed.id,
          abilityId: "01038.powered-gauntlets-action",
          payment: [],
        },
        { target: villain },
      );
      expect(done.accepted).toBe(true);
      const seat = recordEvents(emptyRecord(), done.events, done.state, qa.DEPS).seats[0]!;
      expect(Object.keys(seat.damageBy ?? {})).toEqual(["01038"]);
      expect(seat.damageBy!["01038"]).toBeGreaterThan(0);
    });
    /* eslint-enable @typescript-eslint/no-explicit-any */
  });

  describe("what plays saved on their printed costs", () => {
    const played = (
      t: Awaited<ReturnType<typeof table>>,
      costReduced?: number,
      instanceId: InstanceId = t.ally.instanceId,
    ): GameEvent => ({
      type: "cardPlayed",
      playerId: t.me,
      instanceId,
      cardId: t.ally.cardId,
      resourcesPaid: 0,
      paid: { physical: 0, mental: 0, energy: 0, wild: 0 },
      ...(costReduced !== undefined ? { costReduced } : {}),
    });
    const printed = (t: Awaited<ReturnType<typeof table>>): number =>
      (t.state.cardPool[t.ally.cardId] as { cost: number }).cost;

    test("a reduced play saves the difference; one at its whole printed cost is a free play", async () => {
      const t = await table();
      const cost = printed(t);
      expect(cost).toBeGreaterThan(1);
      const seat = recordEvents(emptyRecord(), [played(t, 1), played(t, cost), played(t)], t.state).seats[0]!;
      expect(seat.costSaved).toEqual({ [t.ally.cardId]: 1 + cost });
      expect(seat.playedFree).toEqual({ [t.ally.cardId]: 1 });
    });

    test("a play abandoned for an unpaid cost takes its saving back off, in a later command", async () => {
      const t = await table();
      const cost = printed(t);
      const kept = recordEvents(emptyRecord(), [played(t, 1)], t.state);
      const attempted = recordEvents(kept, [played(t, cost, t.event.instanceId)], t.state);
      // The abandoned play is the second instance's; the first play's saving stays.
      const after = recordEvents(
        attempted,
        [{ type: "playCostNotPaid", instanceId: t.event.instanceId, playerId: t.me }],
        t.state,
      );
      expect(after.seats[0]!.costSaved).toEqual({ [t.ally.cardId]: 1 });
      expect(after.seats[0]!.playedFree ?? {}).toEqual({});
      expect(after.playSavings).toEqual({ [t.ally.instanceId]: { cardId: t.ally.cardId, saved: 1, free: false } });
    });

    // A failed resource ability re-prices the play after its `cardPlayed` (`playPaymentSettled`).
    const NONE = { physical: 0, mental: 0, energy: 0, wild: 0 };
    const settled = (t: Awaited<ReturnType<typeof table>>, costReduced?: number): GameEvent => ({
      type: "playPaymentSettled",
      playerId: t.me,
      instanceId: t.ally.instanceId,
      paid: NONE,
      overpaid: NONE,
      ...(costReduced !== undefined ? { costReduced } : {}),
    });
    const statsAfter = (t: Awaited<ReturnType<typeof table>>, ...commands: readonly GameEvent[][]) => {
      const record = commands.reduce((all, events) => recordEvents(all, events, t.state), emptyRecord());
      const { costSaved, playedFree, cardsPlayed } = record.seats[0]!;
      return { costSaved, playedFree: playedFree ?? {}, cardsPlayed };
    };

    test("a saving that goes as the payment settles, in a later command, is not counted", async () => {
      const t = await table();
      const cost = printed(t);
      expect(statsAfter(t, [played(t, cost)], [settled(t, 0)])).toEqual({
        costSaved: undefined,
        playedFree: {},
        cardsPlayed: 1,
      });
    });

    test("the settled saving replaces the priced one: less, the same, or more", async () => {
      const t = await table();
      const cost = printed(t);
      const id = t.ally.cardId;
      const one = { costSaved: { [id]: 1 }, playedFree: {}, cardsPlayed: 1 };
      const free = { costSaved: { [id]: cost }, playedFree: { [id]: 1 }, cardsPlayed: 1 };
      expect(statsAfter(t, [played(t, cost), settled(t, 1)])).toEqual(one);
      expect(statsAfter(t, [played(t, 1), settled(t, 1)])).toEqual(one);
      expect(statsAfter(t, [played(t), settled(t, 1)])).toEqual(one);
      expect(statsAfter(t, [played(t, cost), settled(t, cost)])).toEqual(free);
      expect(statsAfter(t, [played(t), settled(t, cost)])).toEqual(free);
      // An engine from before the field: the priced saving stands.
      expect(statsAfter(t, [played(t, cost), settled(t)])).toEqual(free);
    });

    test("only the play that settled changes; abandoned afterwards, its settled saving comes back off", async () => {
      const t = await table();
      const cost = printed(t);
      const id = t.ally.cardId;
      const first = [played(t, cost)];
      const second = [played(t, cost), settled(t, 1)];
      expect(statsAfter(t, first, second)).toEqual({
        costSaved: { [id]: cost + 1 },
        playedFree: { [id]: 1 },
        cardsPlayed: 2,
      });
      const unpaid: GameEvent = { type: "playCostNotPaid", instanceId: t.ally.instanceId, playerId: t.me };
      expect(statsAfter(t, first, second, [unpaid])).toEqual({
        costSaved: { [id]: cost },
        playedFree: { [id]: 1 },
        cardsPlayed: 1,
      });
    });
  });
});
