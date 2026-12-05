/**
 * `discardFromPlay.bind` / `discardFromHand.bind` (`resolve/discarded-this-way.ts`): the cards a discard really put in a
 * discard pile, and how many, for "… if no ally was discarded this way …" (Incited Conflict, community pack Namor).
 *
 * Sources: RRG 1.8 "Discard" (p. 16): a discarded card is placed in its discard pile; "Replacement Effect" (p. 37): a
 * replaced effect "is no longer considered imminent", so a discard an "instead" sent elsewhere did not happen and that
 * card was not discarded this way (the reading `resolve/would-discard.ts` already takes for out-of-play discards).
 */

import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EngineDeps } from "./abilities.js";
import { replay, startSession, type GameSession } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { locateCard, mustInstance, mustPlayer } from "./query.js";
import type { EffectSpec, TargetRef } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubAlly, stubEvent, stubMinion, stubSupport, stubUpgrade } from "./testing/fixtures.js";
import { giveCard } from "./testing/scenario.js";
import { driveSession } from "./testing/drive.js";
import { copiesOf, gameAtFirstTurn, minionEngagedWith, P1, P2, playerCardIntoPlay, playFree } from "./testing/wave3.js";

const you = { kind: "controller" } as const;
const n = (value: number) => ({ kind: "const", value }) as const;
const named = (name: string): TargetRef => ({ kind: "each", query: { name } });
const BOARD: TargetRef = { kind: "each", query: { name: "board" } };

/** Counters on the board read the bind back: `count`, one `noAlly` when no ally is bound, one `<name>` per bound card. */
const READ_GONE: readonly EffectSpec[] = [
  { kind: "addCounters", target: BOARD, counterType: "count", amount: { kind: "var", name: "gone.count" } },
  {
    kind: "if",
    condition: {
      kind: "not",
      of: { kind: "refMatches", ref: { kind: "slot", slot: "gone" }, query: { categories: ["ally"] }, anywhere: true },
    },
    then: [{ kind: "addCounters", target: BOARD, counterType: "noAlly", amount: n(1) }],
  },
  ...["buddy", "pal", "junk", "gizmo"].map((name): EffectSpec => ({
    kind: "if",
    condition: { kind: "refMatches", ref: { kind: "slot", slot: "gone" }, query: { name }, anywhere: true },
    then: [{ kind: "addCounters", target: BOARD, counterType: name, amount: n(1) }],
  })),
];

const event = (id: string, effects: readonly EffectSpec[]) => {
  const ability = stubAbility(`${id}.action`, { trigger: { kind: "action" }, effects: [...effects, ...READ_GONE] });
  return { card: stubEvent({ id, cost: 0, abilities: [ability.ref] }), ability };
};
const DISCARD_ALLIES = event("discard-allies", [
  { kind: "discardFromPlay", target: { kind: "each", query: { categories: ["ally"] } }, bind: "gone" },
]);
const DISCARD_BUDDY = event("discard-buddy", [{ kind: "discardFromPlay", target: named("buddy"), bind: "gone" }]);
const DISCARD_HAND = event("discard-hand", [
  { kind: "discardFromHand", player: you, amount: n(1), random: true, bind: "gone" },
]);
const DISCARD_HAND_CHOSEN = event("discard-hand-chosen", [
  { kind: "discardFromHand", player: you, amount: n(1), bind: "gone" },
]);
const DISCARD_PAL = event("discard-pal", [{ kind: "discardFromPlay", target: named("pal"), bind: "gone" }]);
/** Two discards on one frame reusing one bind; the second finds nothing left to discard. */
const DISCARD_BUDDY_TWICE = event("discard-buddy-twice", [
  { kind: "discardFromPlay", target: named("buddy"), bind: "gone" },
  { kind: "discardFromPlay", target: named("buddy"), bind: "gone" },
]);
const DISCARD_HAND_TWICE = event("discard-hand-twice", [
  { kind: "discardFromHand", player: you, amount: n(1), random: true, bind: "gone" },
  { kind: "discardFromHand", player: you, amount: n(1), random: true, bind: "gone" },
]);
const DISCARD_HAND_THEN_CHOSEN = event("discard-hand-then-chosen", [
  { kind: "discardFromHand", player: you, amount: n(1), random: true, bind: "gone" },
  { kind: "discardFromHand", player: you, amount: n(1), bind: "gone" },
]);
/** "Choose an ally. Return it to its owner's hand, then discard it": the discard finds it out of play. */
const RETURN_THEN_DISCARD = event("return-then-discard", [
  { kind: "chooseTarget", slot: "picked", query: { name: "buddy" }, chooser: you },
  { kind: "takeIntoHand", cards: { kind: "ref", ref: { kind: "slot", slot: "picked" } }, player: you },
  { kind: "discardFromPlay", target: { kind: "slot", slot: "picked" }, bind: "gone" },
]);
/** "Choose an ally. Attach it facedown to Pal, then discard it": the discard finds a facedown attachment, out of play. */
const ATTACH_THEN_DISCARD = event("attach-then-discard", [
  { kind: "chooseTarget", slot: "picked", query: { name: "buddy" }, chooser: you },
  { kind: "attach", card: { kind: "slot", slot: "picked" }, to: named("pal"), facedown: true },
  { kind: "discardFromPlay", target: { kind: "slot", slot: "picked" }, bind: "gone" },
]);
/** "Discard each ally named Thug" with a bind, then "if no ally was discarded this way" read from the count. */
const CONVERT_THEN_DISCARD = event("discard-thug-ally", [
  {
    kind: "discardFromPlay",
    target: { kind: "each", query: { categories: ["ally"], name: "thug" } },
    bind: "gone",
  },
  {
    kind: "if",
    condition: { kind: "compare", left: { kind: "var", name: "gone.count" }, op: "atMost", right: n(0) },
    then: [{ kind: "addCounters", target: BOARD, counterType: "noAllyByCount", amount: n(1) }],
  },
]);
/** "Each player discards 1 card from their hand": a chosen discard asked of each player in turn. */
const EACH_DISCARDS = event("each-discards", [
  { kind: "discardFromHand", player: { kind: "each" }, amount: n(1), bind: "gone" },
]);
const EVENTS = [
  DISCARD_ALLIES,
  DISCARD_BUDDY,
  DISCARD_PAL,
  DISCARD_HAND,
  DISCARD_HAND_CHOSEN,
  DISCARD_BUDDY_TWICE,
  DISCARD_HAND_TWICE,
  DISCARD_HAND_THEN_CHOSEN,
  EACH_DISCARDS,
  RETURN_THEN_DISCARD,
  CONVERT_THEN_DISCARD,
  ATTACH_THEN_DISCARD,
];

const def = (definition: AbilityDefinition) => definition;
/** "Forced Interrupt: When [Pal] would be discarded from play, return it to its owner's hand instead." */
const PAL_SAVER = stubAbility(
  "saver.interrupt",
  def({
    trigger: {
      kind: "interrupt",
      forced: true,
      on: { on: "cardLeavesPlay", targetIs: { name: "pal" }, eventIs: { to: "discard" } },
    },
    effects: [
      {
        kind: "replaceTriggeringEvent",
        with: [{ kind: "takeIntoHand", cards: { kind: "ref", ref: { kind: "eventTarget" } }, player: you }],
      },
    ],
  }),
);
const SAVER = stubSupport({ id: "saver", cost: 0, abilities: [PAL_SAVER.ref] });
/** "Forced Interrupt: When Buddy leaves play, place 1 counter here." Heard, not replaced: Buddy's discard waits, then happens. */
const BUDDY_WATCH = stubAbility(
  "watcher.interrupt",
  def({
    trigger: { kind: "interrupt", forced: true, on: { on: "cardLeavesPlay", targetIs: { name: "buddy" } } },
    effects: [{ kind: "addCounters", target: BOARD, counterType: "watched", amount: n(1) }],
  }),
);
const WATCHER = stubSupport({ id: "watcher", cost: 0, abilities: [BUDDY_WATCH.ref] });
/** "Forced Response: After Buddy is discarded, place 1 counter here." Reads the leaving's destination. */
const BUDDY_DISCARDED = stubAbility(
  "after-discarded.response",
  def({
    trigger: {
      kind: "response",
      forced: true,
      on: { on: "cardLeavesPlay", targetIs: { name: "buddy" }, eventIs: { to: "discard" } },
    },
    effects: [{ kind: "addCounters", target: BOARD, counterType: "afterDiscarded", amount: n(1) }],
  }),
);
const AFTER_DISCARDED = stubSupport({ id: "after-discarded", cost: 0, abilities: [BUDDY_DISCARDED.ref] });
/** "Forced Interrupt: When a card you control would be discarded from your hand, cancel that discard." */
const HAND_KEEPER = stubAbility(
  "hand-keeper.interrupt",
  def({
    trigger: { kind: "interrupt", forced: true, would: true, on: { on: "cardBeingDiscarded", playerIs: "controller" } },
    effects: [{ kind: "replaceTriggeringEvent", with: [] }],
  }),
);
const HAND_KEEPER_CARD = stubSupport({ id: "hand-keeper", cost: 0, abilities: [HAND_KEEPER.ref] });
/** "Forced Interrupt: When a card you control would be discarded from your hand, place 1 counter on the board." Heard only. */
const HAND_WATCH = stubAbility(
  "hand-watch.interrupt",
  def({
    trigger: { kind: "interrupt", forced: true, would: true, on: { on: "cardBeingDiscarded", playerIs: "controller" } },
    effects: [{ kind: "addCounters", target: BOARD, counterType: "handWatched", amount: n(1) }],
  }),
);
const HAND_WATCHER = stubSupport({ id: "hand-watcher", cost: 0, abilities: [HAND_WATCH.ref] });
/** "Forced Interrupt: When Gizmo leaves play, place 1 counter on the board." Heard only, on the attachment. */
const GIZMO_WATCH = stubAbility(
  "gizmo-watch.interrupt",
  def({
    trigger: { kind: "interrupt", forced: true, on: { on: "cardLeavesPlay", targetIs: { name: "gizmo" } } },
    effects: [{ kind: "addCounters", target: BOARD, counterType: "gizmoWatched", amount: n(1) }],
  }),
);
const GIZMO_WATCHER = stubSupport({ id: "gizmo-watcher", cost: 0, abilities: [GIZMO_WATCH.ref] });
const GIZMO = stubUpgrade({ id: "gizmo", cost: 0 });
const BOARD_CARD = stubSupport({ id: "board", cost: 0 });
const BUDDY = stubAlly({ id: "buddy", cost: 0, atk: 1, thw: 1, hp: 3 });
const PAL = stubAlly({ id: "pal", cost: 0, atk: 1, thw: 1, hp: 3 });
const JUNK = stubEvent({ id: "junk", cost: 0 });
const THUG = stubMinion({ id: "thug", atk: 1, sch: 1, hp: 3 });
/** Karma's shape: "take control of that minion and treat it as an ally" while this card is in play (Alicia's Figurine
 * in the community pack does the same). */
const CONVERT_ACTION = stubAbility("converter.action", {
  trigger: { kind: "action" },
  effects: [{ kind: "treatAsAlly", target: named("thug"), traits: [], consequential: 0 }],
});
const CONVERTER = stubSupport({ id: "converter", cost: 0, abilities: [CONVERT_ACTION.ref] });

interface Table {
  readonly state: GameState;
  readonly deps: EngineDeps;
  readonly board: InstanceId;
  readonly buddy: InstanceId;
  readonly pal: InstanceId;
  readonly gizmo: InstanceId | null;
  readonly thug: InstanceId | null;
}

interface TableOptions {
  readonly saver?: boolean;
  readonly handKeeper?: boolean;
  readonly watcher?: boolean;
  readonly afterDiscarded?: boolean;
  readonly handWatcher?: boolean;
  readonly gizmoWatcher?: boolean;
  /** Gizmo attached to Buddy. */
  readonly gizmo?: boolean;
  /**
   * No "would be discarded" interrupt in the registry at all (`listensForWouldDiscard` false), so a random hand discard
   * takes `discardRandomFromHand`; with one in the registry but none in play, the cards go through `splitWouldDiscard`'s
   * `now`.
   */
  readonly noHandListener?: boolean;
  /** A Thug minion engaged with P1. */
  readonly thug?: boolean;
  /** Two players, each holding Junk and Gizmo (a chosen discard then asks each of them). */
  readonly twoPlayers?: boolean;
}

function table(opts: TableOptions = {}): Table {
  const listeners = [
    CONVERT_ACTION,
    PAL_SAVER,
    BUDDY_WATCH,
    BUDDY_DISCARDED,
    GIZMO_WATCH,
    ...(opts.noHandListener ? [] : [HAND_KEEPER, HAND_WATCH]),
  ];
  const deps = depsOf(...listeners, ...EVENTS.map((e) => e.ability));
  const extra = [
    ...(opts.saver ? [SAVER] : []),
    ...(opts.handKeeper ? [HAND_KEEPER_CARD] : []),
    ...(opts.watcher ? [WATCHER] : []),
    ...(opts.afterDiscarded ? [AFTER_DISCARDED] : []),
    ...(opts.handWatcher ? [HAND_WATCHER] : []),
    ...(opts.gizmoWatcher ? [GIZMO_WATCHER] : []),
  ];
  const all = [
    THUG,
    CONVERTER,
    SAVER,
    HAND_KEEPER_CARD,
    WATCHER,
    AFTER_DISCARDED,
    HAND_WATCHER,
    GIZMO_WATCHER,
    BOARD_CARD,
    BUDDY,
    PAL,
    JUNK,
    GIZMO,
  ];
  let state = gameAtFirstTurn({
    cards: [...all, ...EVENTS.map((e) => e.card)],
    deps,
    ...(opts.twoPlayers ? { players: 2 } : {}),
    ...(opts.thug ? { encounter: copiesOf(THUG.id, 6) } : {}),
    deck: [
      BOARD_CARD.id,
      BUDDY.id,
      PAL.id,
      JUNK.id,
      GIZMO.id,
      CONVERTER.id,
      ...extra.map((c) => c.id),
      ...EVENTS.map((e) => e.card.id),
    ],
  });
  const board = playerCardIntoPlay(state, BOARD_CARD.id);
  const buddy = playerCardIntoPlay(board.state, BUDDY.id);
  const pal = playerCardIntoPlay(buddy.state, PAL.id);
  state = pal.state;
  for (const card of extra) state = playerCardIntoPlay(state, card.id).state;
  let gizmo: InstanceId | null = null;
  if (opts.gizmo) {
    const placed = playerCardIntoPlay(state, GIZMO.id);
    gizmo = placed.id;
    const s = placed.state;
    // Surgery: the Gizmo attached to Buddy.
    state = {
      ...s,
      players: s.players.map((p) =>
        p.playerId === P1 ? { ...p, playArea: p.playArea.filter((id) => id !== placed.id) } : p,
      ),
      instances: {
        ...s.instances,
        [placed.id]: { ...mustInstance(s, placed.id), attachedTo: buddy.id },
        [buddy.id]: { ...mustInstance(s, buddy.id), attachments: [placed.id] },
      },
    };
  }
  // Only the junk card in hand (the rest back in the deck), so a discard from hand has one card to take.
  state = {
    ...state,
    players: state.players.map((p) =>
      p.playerId === P1 || opts.twoPlayers ? { ...p, deck: [...p.hand, ...p.deck], hand: [] } : p,
    ),
  };
  state = giveCard(state, P1, JUNK.id).state;
  let thug: InstanceId | null = null;
  if (opts.thug) ({ state, id: thug } = minionEngagedWith(state, THUG.id, P1));
  if (opts.twoPlayers) {
    state = giveCard(state, P1, GIZMO.id).state;
    state = giveCard(giveCard(state, P2, JUNK.id).state, P2, GIZMO.id).state;
  }
  return { state, deps, board: board.id, buddy: buddy.id, pal: pal.id, gizmo, thug };
}

const counters = (state: GameState, id: InstanceId) => mustInstance(state, id).counters;
const expectReplays = (session: GameSession, deps: EngineDeps) => {
  const replayed = replay(session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(session.state);
};

describe("discardFromPlay bind: the cards discarded this way", () => {
  it("a plain discard binds the card, and its count", () => {
    const t = table();
    const { state, session } = playFree(t.state, t.deps, DISCARD_BUDDY.card.id);
    expect(mustPlayer(state, P1).discard).toContain(t.buddy);
    expect(counters(state, t.board)).toMatchObject({ count: 1, buddy: 1 });
    expect(counters(state, t.board).noAlly ?? 0).toBe(0);
    expectReplays(session, t.deps);
  });

  it("a discard that waited for an interrupt which did not replace it still binds the card", () => {
    const t = table({ watcher: true, saver: true });
    const { state, session } = playFree(t.state, t.deps, DISCARD_ALLIES.card.id);
    expect(counters(state, t.board)).toMatchObject({ watched: 1, count: 1, buddy: 1 });
    expect(mustPlayer(state, P1).discard).toContain(t.buddy);
    expectReplays(session, t.deps);
  });

  it("an ally discarded with its upgrade binds the ally only, whether or not the upgrade's leaving is heard", () => {
    for (const gizmoWatcher of [false, true]) {
      const t = table({ gizmo: true, gizmoWatcher });
      const { state, session } = playFree(t.state, t.deps, DISCARD_BUDDY.card.id);
      expect(mustPlayer(state, P1).discard).toEqual(expect.arrayContaining([t.buddy, t.gizmo]));
      expect(counters(state, t.board)).toMatchObject({ count: 1, buddy: 1 });
      expect(counters(state, t.board).gizmo ?? 0).toBe(0);
      expect(counters(state, t.board).gizmoWatched ?? 0).toBe(gizmoWatcher ? 1 : 0);
      expectReplays(session, t.deps);
    }
  });

  it("a discard an interrupt replaced (returned to hand instead) binds nothing for that card", () => {
    const t = table({ saver: true });
    const { state, session } = playFree(t.state, t.deps, DISCARD_PAL.card.id);
    expect(mustPlayer(state, P1).hand).toContain(t.pal);
    expect(mustPlayer(state, P1).discard).not.toContain(t.pal);
    expect(counters(state, t.board).count ?? 0).toBe(0);
    expect(counters(state, t.board)).toMatchObject({ noAlly: 1 });
    expectReplays(session, t.deps);
  });

  it("a mixed group (two allies, one replaced) binds only the one really discarded", () => {
    const t = table({ saver: true });
    const { state, session } = playFree(t.state, t.deps, DISCARD_ALLIES.card.id);
    expect(mustPlayer(state, P1).discard).toContain(t.buddy);
    expect(mustPlayer(state, P1).hand).toContain(t.pal);
    expect(counters(state, t.board)).toMatchObject({ count: 1, buddy: 1 });
    expect(counters(state, t.board).pal ?? 0).toBe(0);
    expect(counters(state, t.board).noAlly ?? 0).toBe(0);
    expectReplays(session, t.deps);
  });

  it("'if no ally was discarded this way' reads true when every ally's discard was replaced, false otherwise", () => {
    const replacedAll = (() => {
      const t = table({ saver: true });
      // Buddy gone first, by Manual surgery: only Pal is left, and its discard is replaced.
      const state = {
        ...t.state,
        players: t.state.players.map((p) =>
          p.playerId === P1 ? { ...p, playArea: p.playArea.filter((id) => id !== t.buddy) } : p,
        ),
      };
      return { t, played: playFree(state, t.deps, DISCARD_ALLIES.card.id).state };
    })();
    expect(counters(replacedAll.played, replacedAll.t.board)).toMatchObject({ noAlly: 1 });
    const t = table();
    const plain = playFree(t.state, t.deps, DISCARD_ALLIES.card.id).state;
    expect(counters(plain, t.board)).toMatchObject({ count: 2, buddy: 1, pal: 1 });
    expect(counters(plain, t.board).noAlly ?? 0).toBe(0);
  });
});

describe("discardFromHand bind", () => {
  it("a random discard binds the card it discarded", () => {
    const t = table();
    const { state, session } = playFree(t.state, t.deps, DISCARD_HAND.card.id);
    expect(counters(state, t.board)).toMatchObject({ count: 1, junk: 1, noAlly: 1 });
    expectReplays(session, t.deps);
  });

  it("a chosen discard (the only card, so no choice) binds the card", () => {
    const t = table();
    const { state } = playFree(t.state, t.deps, DISCARD_HAND_CHOSEN.card.id);
    expect(counters(state, t.board)).toMatchObject({ count: 1, junk: 1 });
  });

  it("binds the card whether or not a 'would be discarded' interrupt is in the game, heard and not replacing", () => {
    for (const opts of [{ noHandListener: true }, {}, { handWatcher: true }] as const) {
      for (const played of [DISCARD_HAND, DISCARD_HAND_CHOSEN]) {
        const t = table(opts);
        const { state, session } = playFree(t.state, t.deps, played.card.id);
        expect(mustPlayer(state, P1).hand).toEqual([]);
        expect(counters(state, t.board)).toMatchObject({ count: 1, junk: 1 });
        expect(counters(state, t.board).handWatched ?? 0).toBe("handWatcher" in opts ? 1 : 0);
        expectReplays(session, t.deps);
      }
    }
  });

  it("a discard a 'would be discarded' interrupt replaced binds nothing", () => {
    for (const played of [DISCARD_HAND, DISCARD_HAND_CHOSEN]) {
      const t = table({ handKeeper: true });
      const { state } = playFree(t.state, t.deps, played.card.id);
      expect(mustPlayer(state, P1).hand.length).toBe(1);
      expect(counters(state, t.board).count ?? 0).toBe(0);
      expect(counters(state, t.board).junk ?? 0).toBe(0);
    }
  });
});

describe("a bind is opened once per discard effect", () => {
  it("a second discard reusing the bind reads only its own result (nothing), not the first one's", () => {
    const t = table();
    const { state, session } = playFree(t.state, t.deps, DISCARD_BUDDY_TWICE.card.id);
    expect(mustPlayer(state, P1).discard).toContain(t.buddy);
    expect(counters(state, t.board).count ?? 0).toBe(0);
    expect(counters(state, t.board).buddy ?? 0).toBe(0);
    expect(counters(state, t.board)).toMatchObject({ noAlly: 1 });
    expectReplays(session, t.deps);
  });

  it("the same for a hand discard reused by a random or a chosen one with an empty hand", () => {
    for (const played of [DISCARD_HAND_TWICE, DISCARD_HAND_THEN_CHOSEN]) {
      const t = table();
      const { state, session } = playFree(t.state, t.deps, played.card.id);
      expect(mustPlayer(state, P1).hand).toEqual([]);
      expect(counters(state, t.board).count ?? 0).toBe(0);
      expect(counters(state, t.board).junk ?? 0).toBe(0);
      expectReplays(session, t.deps);
    }
  });

  it("a chosen discard asked of each player keeps every player's card as it resumes after each choice", () => {
    for (const opts of [{}, { handWatcher: true }] as const) {
      const t = table({ twoPlayers: true, ...opts });
      const { state, session } = playFree(t.state, t.deps, EACH_DISCARDS.card.id);
      // Each player chose (two answers in the log), so the effect ran again after the first answer.
      expect(session.log.commands.filter((command) => command.type === "resolveChoice").length).toBe(2);
      expect(mustPlayer(state, P1).hand.length).toBe(1);
      expect(mustPlayer(state, P2).hand.length).toBe(1);
      const bound = (counters(state, t.board).junk ?? 0) + (counters(state, t.board).gizmo ?? 0);
      expect(counters(state, t.board)).toMatchObject({ count: 2 });
      expect(bound).toBeGreaterThanOrEqual(1);
      expectReplays(session, t.deps);
    }
  });
});

describe("a chosen card that left play before its discard (RRG 1.8 'In Play and Out of Play', p. 23)", () => {
  it("is not discarded from the hand it went back to, and binds nothing", () => {
    const t = table();
    const { state, session } = playFree(t.state, t.deps, RETURN_THEN_DISCARD.card.id);
    expect(mustPlayer(state, P1).hand).toContain(t.buddy);
    expect(mustPlayer(state, P1).discard).not.toContain(t.buddy);
    expect(counters(state, t.board).count ?? 0).toBe(0);
    expect(counters(state, t.board)).toMatchObject({ noAlly: 1 });
    expectReplays(session, t.deps);
  });

  it("is not discarded once it is a facedown attachment (out of play), and binds nothing", () => {
    const t = table();
    const { state, session } = playFree(t.state, t.deps, ATTACH_THEN_DISCARD.card.id);
    const buddy = mustInstance(state, t.buddy);
    expect(buddy.attachedTo).not.toBeNull();
    expect(buddy.facedownAs?.kind).toBe("blank");
    expect(mustPlayer(state, P1).discard).not.toContain(t.buddy);
    expect(counters(state, t.board).count ?? 0).toBe(0);
    expectReplays(session, t.deps);
  });
});

/** P1's deck and discard pile emptied (the deck set aside): the next card into the discard pile resets the deck. */
const emptyDeck = (state: GameState): GameState => ({
  ...state,
  players: state.players.map((p) =>
    p.playerId === P1 ? { ...p, setAside: [...p.setAside, ...p.deck, ...p.discard], deck: [], discard: [] } : p,
  ),
});

describe("a card discarded into the pile of an empty deck is still discarded this way (RRG 1.8 'Player Deck', p. 33)", () => {
  it("from play: the deck resets with the card in it at once, and the bind still has it", () => {
    for (const opts of [{ afterDiscarded: true }, { watcher: true, afterDiscarded: true }] as const) {
      const t = table(opts);
      const { state, session } = playFree(emptyDeck(t.state), t.deps, DISCARD_BUDDY.card.id);
      // The reset shuffled the discard pile into the new deck.
      expect(mustPlayer(state, P1).deck).toContain(t.buddy);
      expect(counters(state, t.board)).toMatchObject({ count: 1, buddy: 1 });
      expect(counters(state, t.board).noAlly ?? 0).toBe(0);
      expect(counters(state, t.board).watched ?? 0).toBe("watcher" in opts ? 1 : 0);
      // "After Buddy is discarded" hears it on both paths: the leaving reports the discard pile it was sent to.
      expect(counters(state, t.board)).toMatchObject({ afterDiscarded: 1 });
      expectReplays(session, t.deps);
    }
  });

  it("from hand: random and chosen, with and without a 'would be discarded' interrupt", () => {
    for (const opts of [{ noHandListener: true }, {}, { handWatcher: true }] as const) {
      for (const played of [DISCARD_HAND, DISCARD_HAND_CHOSEN]) {
        const t = table(opts);
        const { state, session } = playFree(emptyDeck(t.state), t.deps, played.card.id);
        expect(mustPlayer(state, P1).hand).toEqual([]);
        expect(mustPlayer(state, P1).deck).toContain(mustPlayer(t.state, P1).hand[0]);
        expect(counters(state, t.board)).toMatchObject({ count: 1, junk: 1 });
        expectReplays(session, t.deps);
      }
    }
  });
});

describe("a minion treated as an ally, then discarded (Alicia's Figurine and Incited Conflict, #1210 review)", () => {
  it("is bound and counted, so 'no ally was discarded this way' read from the count is false", () => {
    const t = table({ thug: true });
    const placed = playerCardIntoPlay(t.state, CONVERTER.id);
    const converted = driveSession(startSession(placed.state), t.deps, [
      { type: "useAbility", playerId: P1, cardInstanceId: placed.id, abilityId: CONVERT_ACTION.ref.id, payment: [] },
    ]).session.state;
    expect(mustInstance(converted, t.thug!).treatedAs?.kind).toBe("ally");
    const { state, session } = playFree(converted, t.deps, CONVERT_THEN_DISCARD.card.id);
    const thug = t.thug!;
    expect(locateCard(state, thug)?.kind).toBe("encounterDiscard");
    expect(counters(state, t.board).count ?? 0).toBe(1);
    expect(counters(state, t.board).noAllyByCount ?? 0).toBe(0);
    // The bound card is read as it is now: a minion again (`leaveNow` clears `treatedAs`). So the card's type is no
    // test of "was an ally when discarded"; the count of an ally-only discard is.
    expect(counters(state, t.board).noAlly ?? 0).toBe(1);
    expectReplays(session, t.deps);
  });
});
