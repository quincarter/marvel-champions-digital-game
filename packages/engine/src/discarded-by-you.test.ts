/**
 * `TriggerEvent cardLeavesPlay.discardedBy` and `EventPattern.discardedByYou` (issue #1176): "Interrupt: When
 * **you** discard The Silver Surfboard, …" (community pack `silver-surfer-dh`). The card is discarded by a player when
 * they pay a cost that discards it (Cosmic Speed's "discard The Silver Surfboard →"), resolve a player card's effect
 * that discards it, or resolve an encounter card's effect that has "you" discard it ("discard an upgrade you control":
 * RRG 1.8 "You, Your", p. 49, the player resolving it performs it). An encounter card's effect acting on its own
 * (naming the card), the game's own discards (an attachment going with its host) and another player's discard are not
 * "you" discarding it. The interrupt opens before the card moves, as any "when … leaves play" interrupt does (RRG 1.8
 * "Interrupt", p. 25).
 *
 * Synthetic cards only: a board (the Surfboard) with that interrupt, a witness that counts it, and the discarders.
 */

import { describe, expect, it } from "vitest";
import type { AbilityCost, EngineDeps } from "./abilities.js";
import { replay } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId } from "./ids.js";
import { mustInstance, mustPlayer } from "./query.js";
import { cardsInPlay } from "./select.js";
import type { EffectSpec, TargetRef } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { runCommandsPicking } from "./testing/drive.js";
import { stubAlly, stubEvent, stubSupport, stubTreachery, stubUpgrade } from "./testing/fixtures.js";
import { defaultPick, giveCard } from "./testing/scenario.js";
import {
  copiesOf,
  gameAtFirstTurn,
  onTopOfEncounterDeck,
  P1,
  P2,
  playerCardIntoPlay,
  playFree,
} from "./testing/wave3.js";

const BOARD_ID = "board.interrupt";
const named = (name: string): TargetRef => ({ kind: "each", query: { name } });
/** "Forced Interrupt: When you discard this card, place 1 heard counter on the witness." */
const BOARD_INTERRUPT = stubAbility(BOARD_ID, {
  trigger: {
    kind: "interrupt",
    forced: true,
    on: { on: "cardLeavesPlay", selfIs: "target", eventIs: { to: "discard" }, discardedByYou: true },
  },
  effects: [
    { kind: "addCounters", target: named("witness"), counterType: "heard", amount: { kind: "const", value: 1 } },
  ],
});
/** "Action: Discard this card → place 1 paid counter on the witness." (a `discardSelf` cost). */
const BOARD_ACTION = stubAbility("board.action", {
  trigger: { kind: "action" },
  cost: { discardSelf: true },
  effects: [
    { kind: "addCounters", target: named("witness"), counterType: "paid", amount: { kind: "const", value: 1 } },
  ],
});
const BOARD = stubUpgrade({ id: "board", cost: 0, abilities: [BOARD_INTERRUPT.ref, BOARD_ACTION.ref] });
const WITNESS = stubSupport({ id: "witness", cost: 0 });
const BUDDY = stubAlly({ id: "buddy", cost: 0, atk: 1, thw: 1, hp: 3 });
const FILLER = stubTreachery({ id: "filler", boostIcons: 0 });

/** A player event and a treachery (When Revealed) that each resolve `effects`. */
function sources(id: string, effects: readonly EffectSpec[], cost?: AbilityCost) {
  const action = stubAbility(`${id}.action`, { trigger: { kind: "action" }, effects, ...(cost ? { cost } : {}) });
  const revealed = stubAbility(`bad-${id}.when-revealed`, { trigger: { kind: "whenRevealed" }, effects });
  return {
    abilities: [action, revealed],
    event: stubEvent({ id, cost: 0, abilities: [action.ref] }),
    treachery: stubTreachery({ id: `bad-${id}`, boostIcons: 0, abilities: [revealed.ref] }),
  };
}

// "Discard the board."
const DISCARD = sources("discard", [{ kind: "discardFromPlay", target: named("board") }]);
// "Put the board into its owner's discard pile."
const TO_DISCARD = sources("to-discard", [
  { kind: "moveCards", cards: { kind: "ref", ref: named("board") }, to: "discard" },
]);
// "Return the board to its owner's hand."
const TO_HAND = sources("to-hand", [{ kind: "moveCards", cards: { kind: "ref", ref: named("board") }, to: "hand" }]);
// "Discard Buddy." (the board goes with its host)
const DISCARD_HOST = sources("discard-host", [{ kind: "discardFromPlay", target: named("buddy") }]);
// "Discard an upgrade you control → place 1 paid counter on the witness." (Cosmic Speed's cost)
const SPEED = sources(
  "speed",
  [{ kind: "addCounters", target: named("witness"), counterType: "paid", amount: { kind: "const", value: 1 } }],
  { discardCards: { slot: "paid", query: { name: "board" }, min: 1, max: 1 } },
);
// "Reveal the top card of the encounter deck."
const REVEAL = sources("reveal", [{ kind: "revealEncounterCard", player: { kind: "controller" } }]);
// "Discard an upgrade you control." (a choice limited to cards you control)
const DISCARD_YOURS = sources("discard-yours", [
  { kind: "chooseTarget", slot: "u", query: { name: "board", controller: "you" }, chooser: { kind: "controller" } },
  { kind: "discardFromPlay", target: { kind: "slot", slot: "u" } },
]);
// "Put each upgrade you control into its owner's discard pile."
const TO_DISCARD_YOURS = sources("to-discard-yours", [
  {
    kind: "moveCards",
    cards: { kind: "ref", ref: { kind: "each", query: { name: "board", controller: "you" } } },
    to: "discard",
  },
]);
// "Discard an upgrade you control." picked with `chooseCards` (Laser Strike 23031's shape).
const CHOOSE_YOURS = sources("choose-yours", [
  {
    kind: "chooseCards",
    slot: "u",
    from: { kind: "ref", ref: { kind: "each", query: { name: "board", controller: "you" } } },
    chooser: { kind: "controller" },
    min: 1,
    max: 1,
  },
  { kind: "moveCards", cards: { kind: "ref", ref: { kind: "slot", slot: "u" } }, to: "discard" },
]);
// "Discard the upgrade you control with the lowest cost." ("I'll Take That" 40158's shape: a superlative bound, then a
// pick among the tied.)
const LOWEST_YOURS = sources("lowest-yours", [
  {
    kind: "bindTargets",
    slot: "low",
    target: {
      kind: "superlative",
      among: { kind: "each", query: { categories: ["upgrade"], controller: "you" } },
      order: "lowest",
      measure: { kind: "printedCost", of: { kind: "slot", slot: "candidate" } },
      leavesPlay: true,
    },
  },
  { kind: "chooseTarget", slot: "pick", query: { inSlot: "low" }, chooser: { kind: "controller" } },
  { kind: "discardFromPlay", target: { kind: "slot", slot: "pick" } },
]);
// "Discard each upgrade you control." through a bound slot.
const BOUND_YOURS = sources("bound-yours", [
  { kind: "bindTargets", slot: "b", target: { kind: "each", query: { name: "board", controller: "you" } } },
  { kind: "discardFromPlay", target: { kind: "slot", slot: "b" } },
]);
// "Discard each upgrade." (names no player)
const DISCARD_EACH = sources("discard-each", [
  { kind: "bindTargets", slot: "e", target: { kind: "each", query: { categories: ["upgrade"] } } },
  { kind: "discardFromPlay", target: { kind: "slot", slot: "e" } },
]);
// A slot bound in two branches, one "an upgrade you control", one "each upgrade": not only cards you control.
const BRANCHES = sources("branches", [
  {
    kind: "if",
    condition: { kind: "exists", query: { name: "board" } },
    then: [{ kind: "bindTargets", slot: "t", target: { kind: "each", query: { categories: ["upgrade"] } } }],
    otherwise: [
      { kind: "bindTargets", slot: "t", target: { kind: "each", query: { name: "board", controller: "you" } } },
    ],
  },
  { kind: "discardFromPlay", target: { kind: "slot", slot: "t" } },
]);
// A choice `inSlot` of a slot holding every upgrade: not only cards you control.
const IN_SLOT_EACH = sources("in-slot-each", [
  { kind: "bindTargets", slot: "all", target: { kind: "each", query: { categories: ["upgrade"] } } },
  { kind: "chooseTarget", slot: "pick", query: { inSlot: "all" }, chooser: { kind: "controller" } },
  { kind: "discardFromPlay", target: { kind: "slot", slot: "pick" } },
]);
// "For each upgrade you control, discard it."
const FOR_EACH_YOURS = sources("for-each-yours", [
  {
    kind: "forEachCard",
    cards: { kind: "each", query: { name: "board", controller: "you" } },
    slot: "t",
    effects: [{ kind: "discardFromPlay", target: { kind: "slot", slot: "t" } }],
  },
]);
// The slot bound to an upgrade you control, then rebound by a `forEachCard` over each upgrade: not yours.
const FOR_EACH_MIXED = sources("for-each-mixed", [
  { kind: "bindTargets", slot: "t", target: { kind: "each", query: { name: "board", controller: "you" } } },
  {
    kind: "forEachCard",
    cards: { kind: "each", query: { categories: ["upgrade"] } },
    slot: "t",
    effects: [{ kind: "discardFromPlay", target: { kind: "slot", slot: "t" } }],
  },
]);
// A choice of an upgrade you control, its slot also bound by an effect this reading does not follow (`bind`).
const ALSO_BOUND = sources("also-bound", [
  { kind: "countBoostIcons", cards: { kind: "each", query: { name: "board" } }, bind: "t" },
  { kind: "chooseTarget", slot: "t", query: { name: "board", controller: "you" }, chooser: { kind: "controller" } },
  { kind: "discardFromPlay", target: { kind: "slot", slot: "t" } },
]);
// The same, the slot also bound by a binder this reading does not recognise (a `choosePlayer`'s `slot`).
const ALSO_CHOSEN = sources("also-chosen", [
  { kind: "choosePlayer", slot: "t", chooser: { kind: "controller" } },
  { kind: "chooseTarget", slot: "t", query: { name: "board", controller: "you" }, chooser: { kind: "controller" } },
  { kind: "discardFromPlay", target: { kind: "slot", slot: "t" } },
]);
// "Discard an upgrade you control", the group named by `controlledBy` the controller.
const CONTROLLED_BY_YOU = sources("controlled-by-you", [
  {
    kind: "chooseTarget",
    slot: "u",
    query: { name: "board", controlledBy: { kind: "controller" } },
    chooser: { kind: "controller" },
  },
  { kind: "discardFromPlay", target: { kind: "slot", slot: "u" } },
]);
// "Discard an upgrade or a minion you control." (an `anyOf` each of whose branches is limited to cards you control)
const ANY_OF_YOURS = sources("any-of-yours", [
  {
    kind: "chooseTarget",
    slot: "u",
    query: {
      anyOf: [
        { name: "board", controller: "you" },
        { categories: ["minion"], controller: "you" },
      ],
    },
    chooser: { kind: "controller" },
  },
  { kind: "discardFromPlay", target: { kind: "slot", slot: "u" } },
]);
// "Discard an upgrade you control or a minion." (one branch is not limited to cards you control): not yours.
const ANY_OF_MIXED = sources("any-of-mixed", [
  {
    kind: "chooseTarget",
    slot: "u",
    query: { anyOf: [{ name: "board", controller: "you" }, { categories: ["minion"] }] },
    chooser: { kind: "controller" },
  },
  { kind: "discardFromPlay", target: { kind: "slot", slot: "u" } },
]);
const ALL = [
  ANY_OF_YOURS,
  ANY_OF_MIXED,
  DISCARD,
  TO_DISCARD,
  TO_HAND,
  DISCARD_HOST,
  SPEED,
  REVEAL,
  DISCARD_YOURS,
  TO_DISCARD_YOURS,
  CHOOSE_YOURS,
  LOWEST_YOURS,
  BOUND_YOURS,
  DISCARD_EACH,
  BRANCHES,
  IN_SLOT_EACH,
  FOR_EACH_YOURS,
  FOR_EACH_MIXED,
  ALSO_BOUND,
  ALSO_CHOSEN,
  CONTROLLED_BY_YOU,
];

const deps: EngineDeps = depsOf(BOARD_INTERRUPT, BOARD_ACTION, ...ALL.flatMap((set) => set.abilities));

interface Table {
  readonly state: GameState;
  readonly board: InstanceId;
  readonly witness: InstanceId;
  readonly buddy: InstanceId;
}

/** P1 controls the witness and Buddy; the board is in `boardOwner`'s play area (on Buddy with `onBuddy`). */
function table(options: { readonly players?: 1 | 2; readonly onBuddy?: boolean } = {}): Table {
  const start = gameAtFirstTurn({
    players: options.players ?? 1,
    cards: [BOARD, WITNESS, BUDDY, FILLER, ...ALL.flatMap((set) => [set.event, set.treachery])],
    deps,
    deck: [BOARD.id, WITNESS.id, BUDDY.id, ...ALL.map((set) => set.event.id)],
    encounter: [...ALL.map((set) => set.treachery.id), ...copiesOf(FILLER.id, 20)],
  });
  const witness = playerCardIntoPlay(start, WITNESS.id);
  const buddy = playerCardIntoPlay(witness.state, BUDDY.id);
  const board = playerCardIntoPlay(buddy.state, BOARD.id, options.players === 2 ? P2 : P1);
  let state = board.state;
  if (options.onBuddy) {
    state = {
      ...state,
      players: state.players.map((p) =>
        p.playerId === P1 ? { ...p, playArea: p.playArea.filter((id) => id !== board.id) } : p,
      ),
      instances: {
        ...state.instances,
        [board.id]: { ...mustInstance(state, board.id), attachedTo: buddy.id },
        [buddy.id]: { ...mustInstance(state, buddy.id), attachments: [board.id] },
      },
    };
  }
  return { state, board: board.id, witness: witness.id, buddy: buddy.id };
}

function resolve(state: GameState, source: ReturnType<typeof sources>, from: "player" | "encounter") {
  if (from === "player") return playFree(state, deps, source.event.id);
  return playFree(onTopOfEncounterDeck(state, source.treachery.id), deps, REVEAL.event.id);
}

/** Who each initiated leaving of `id` names as its discarder: `"none"` when it names nobody. */
const discarders = (events: readonly GameEvent[], id: InstanceId): readonly string[] =>
  events.flatMap((e) =>
    e.type === "triggerEvent" &&
    e.phase === "initiated" &&
    e.event.kind === "cardLeavesPlay" &&
    e.event.instanceId === id
      ? [e.event.discardedBy ?? "none"]
      : [],
  );
const heardCount = (state: GameState, witness: InstanceId) => mustInstance(state, witness).counters.heard ?? 0;
/** The board's interrupt resolved before the board was discarded: it was still in play as the window ran. */
function interruptedBeforeTheMove(events: readonly GameEvent[], board: InstanceId): boolean {
  const resolved = events.findIndex((e) => e.type === "abilityResolved" && `${e.abilityId}` === BOARD_ID);
  const moved = events.findIndex((e) => e.type === "cardDiscardedFromPlay" && e.instanceId === board);
  return resolved >= 0 && moved > resolved;
}

describe("cardLeavesPlay.discardedBy: 'when you discard [this card]'", () => {
  it("a cost you pay that discards it is you discarding it: the interrupt resolves before it moves", () => {
    const t = table();
    const given = giveCard(t.state, P1, SPEED.event.id);
    const { state, events, session } = runCommandsPicking(given.state, deps, defaultPick, {
      type: "playCard",
      playerId: P1,
      cardInstanceId: given.id,
      payment: [],
      attachToInstanceId: null,
      costChoices: { paid: [t.board] },
    });

    expect(discarders(events, t.board)).toEqual([P1]);
    expect(interruptedBeforeTheMove(events, t.board)).toBe(true);
    expect(mustInstance(state, t.witness).counters).toEqual({ heard: 1, paid: 1 });
    expect(mustPlayer(state, P1).discard).toContain(t.board);
    const replayed = replay(session.log, deps);
    if (!replayed.ok) throw new Error(replayed.error.message);
    expect(replayed.state).toEqual(session.state);
  });

  it("its own 'discard this card' cost is you discarding it", () => {
    const t = table();
    const { state, events } = runCommandsPicking(t.state, deps, defaultPick, {
      type: "useAbility",
      playerId: P1,
      cardInstanceId: t.board,
      abilityId: BOARD_ACTION.ref.id,
      payment: [],
    });
    expect(discarders(events, t.board)).toEqual([P1]);
    expect(mustInstance(state, t.witness).counters).toEqual({ heard: 1, paid: 1 });
  });

  it("a player card's effect you resolve is you discarding it, by a discard or a move to the discard pile", () => {
    for (const source of [DISCARD, TO_DISCARD]) {
      const t = table();
      const { state, events } = resolve(t.state, source, "player");
      expect(discarders(events, t.board)).toEqual([P1]);
      expect(interruptedBeforeTheMove(events, t.board)).toBe(true);
      expect(heardCount(state, t.witness)).toBe(1);
      expect(cardsInPlay(state)).not.toContain(t.board);
    }
  });

  it("an encounter card's effect acting on its own (naming the card) is not you discarding it", () => {
    for (const source of [DISCARD, TO_DISCARD]) {
      const t = table();
      const { state, events } = resolve(t.state, source, "encounter");
      expect(discarders(events, t.board)).toEqual([]);
      expect(heardCount(state, t.witness)).toBe(0);
      expect(mustPlayer(state, P1).discard).toContain(t.board);
    }
  });

  it("an encounter card's effect that has you discard a card you control is you discarding it", () => {
    for (const source of [DISCARD_YOURS, TO_DISCARD_YOURS]) {
      const t = table();
      const { state, events } = resolve(t.state, source, "encounter");
      expect(discarders(events, t.board)).toEqual([P1]);
      expect(interruptedBeforeTheMove(events, t.board)).toBe(true);
      expect(heardCount(state, t.witness)).toBe(1);
      expect(mustPlayer(state, P1).discard).toContain(t.board);
    }
  });

  it("an encounter card's effect that discards a card you control is you discarding it, however it is picked", () => {
    // RRG v1.8 "You, Your", p. 49: the player resolving the effect performs the discard, whether the card is chosen
    // (`chooseCards`), ranked (a superlative over cards you control) or bound (`bindTargets`).
    for (const source of [CHOOSE_YOURS, LOWEST_YOURS, BOUND_YOURS, FOR_EACH_YOURS, CONTROLLED_BY_YOU, ANY_OF_YOURS]) {
      const t = table();
      const { state, events } = resolve(t.state, source, "encounter");
      expect(discarders(events, t.board), source.event.id).toEqual([P1]);
      expect(interruptedBeforeTheMove(events, t.board), source.event.id).toBe(true);
      expect(heardCount(state, t.witness), source.event.id).toBe(1);
      expect(mustPlayer(state, P1).discard).toContain(t.board);
    }
  });

  it("an encounter card's effect that names no player ('discard each upgrade') is not you discarding it", () => {
    const t = table();
    const { state, events } = resolve(t.state, DISCARD_EACH, "encounter");
    expect(discarders(events, t.board)).toEqual([]);
    expect(heardCount(state, t.witness)).toBe(0);
    expect(mustPlayer(state, P1).discard).toContain(t.board);
  });

  it("a slot not only of cards you control is not you discarding: mixed branches, inSlot, a rebind, another binder", () => {
    for (const source of [BRANCHES, IN_SLOT_EACH, FOR_EACH_MIXED, ALSO_BOUND, ALSO_CHOSEN, ANY_OF_MIXED]) {
      const t = table();
      const { state, events } = resolve(t.state, source, "encounter");
      expect(discarders(events, t.board), source.event.id).toEqual([]);
      expect(heardCount(state, t.witness), source.event.id).toBe(0);
      expect(mustPlayer(state, P1).discard, source.event.id).toContain(t.board);
    }
  });

  it("a return to hand is no discard", () => {
    const t = table();
    const { state } = resolve(t.state, TO_HAND, "player");
    expect(heardCount(state, t.witness)).toBe(0);
    expect(mustPlayer(state, P1).hand).toContain(t.board);
  });

  it("going with its discarded host is the game's discard, not yours", () => {
    const t = table({ onBuddy: true });
    const { state } = resolve(t.state, DISCARD_HOST, "player");
    expect(heardCount(state, t.witness)).toBe(0);
    expect(mustPlayer(state, P1).discard).toEqual(expect.arrayContaining([t.buddy, t.board]));
  });

  it("another player's discard is not yours: P1's effect discarding P2's board is not heard by P2's board", () => {
    const t = table({ players: 2 });
    const { state, events } = resolve(t.state, DISCARD, "player");
    // Nothing hears P1 discarding it, so no leaving is announced at all.
    expect(discarders(events, t.board)).toEqual([]);
    expect(heardCount(state, t.witness)).toBe(0);
    expect(mustPlayer(state, P2).discard).toContain(t.board);
  });
});
