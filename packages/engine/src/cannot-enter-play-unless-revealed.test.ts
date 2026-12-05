/**
 * "This card cannot enter play unless it is revealed." (Giganto, community pack `ff-mole-man-dh`; #1214):
 * `RuleSpec cannotEnterPlay` with `cards: { self: true }` and `exceptRevealed`, printed on the card itself.
 *
 * RRG 1.8 "Enters Play" (p. 18): playing a card, putting it into play by a card ability and revealing it from the
 * encounter deck are all ways a card enters play. "Reveal" (p. 38): a revealed minion "enters play in the play area of
 * the player revealing it", and the same procedure applies when card text reveals one "from the encounter deck or any
 * other game area". The card's own rule is read while it is out of play (RRG 1.8 "Ability", p. 4).
 *
 * Synthetic cards only.
 */

import { flat, type CardId } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { EngineDeps } from "./abilities.js";
import { replay, startSession } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId } from "./ids.js";
import { activeEncounterDeckId, encounterDeckOf, locateCard } from "./query.js";
import { enterPlayBarMessage } from "./rules.js";
import { cardsInPlay, matchesQuery } from "./select.js";
import type { EffectSpec } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubEvent, stubMainScheme, stubMinion, stubTreachery, stubVillain } from "./testing/fixtures.js";
import { giveCard } from "./testing/scenario.js";
import { copiesOf, gameAtFirstTurn, minionEngagedWith, P1 } from "./testing/wave3.js";

const you = { kind: "controller" } as const;

const ONLY_REVEALED = stubAbility("giganto.only-revealed", {
  trigger: { kind: "constant", rules: [{ kind: "cannotEnterPlay", cards: { self: true }, exceptRevealed: true }] },
  effects: [],
});
const GIGANTO = stubMinion({ id: "giganto", atk: 3, sch: 1, hp: 9, abilities: [ONLY_REVEALED.ref] });
/** The same minion with no such text: the effects below do put it into play. */
const MOLOID = stubMinion({ id: "moloid", atk: 1, sch: 1, hp: 2 });
/** A pack minion printed with "Minions cannot enter play.": not about itself out of play, so not read there. */
const NO_MINIONS = stubAbility("tunneler.no-minions", {
  trigger: { kind: "constant", rules: [{ kind: "cannotEnterPlay", cards: { categories: ["minion"] } }] },
  effects: [],
});
const TUNNELER = stubMinion({ id: "tunneler", atk: 1, sch: 1, hp: 3, abilities: [NO_MINIONS.ref] });

const action = (id: string, ...effects: EffectSpec[]) => {
  const ability = stubAbility(`${id}.action`, { trigger: { kind: "action" }, effects });
  return { card: stubEvent({ id, cost: 0, abilities: [ability.ref] }), ability };
};
/** "Reveal the top card of the encounter deck." */
const REVEAL = action("reveal", { kind: "revealEncounterCard", player: you });
/** "Put [title] into play engaged with you" (wherever it is: the encounter deck, its discard, the set-aside area). */
const summon = (name: string) =>
  action(`summon-${name}`, { kind: "putIntoPlay", card: { kind: "find", query: { name } }, controller: you });
const SUMMON_GIGANTO = summon(GIGANTO.name);
const SUMMON_MOLOID = summon(MOLOID.name);
const SUMMON_TUNNELER = summon(TUNNELER.name);
/** "Reveal [title]" (wherever it is: here the set-aside area or the encounter discard pile). */
const REVEAL_GIGANTO = action("reveal-giganto", {
  kind: "revealCard",
  cards: { kind: "find", query: { name: GIGANTO.name } },
  player: you,
});
/** "Choose a minion that can enter play and put it into play engaged with you." */
const CALL_UP = action(
  "call-up",
  {
    kind: "chooseCards",
    slot: "taken",
    from: { kind: "ref", ref: { kind: "find", query: { categories: ["minion"], canEnterPlay: you } } },
    chooser: you,
    min: 1,
    max: 1,
  },
  { kind: "putIntoPlay", card: { kind: "slot", slot: "taken" }, controller: you },
);
/** "Swap [the Moloid in play] with Giganto." */
const SWAP = action("swap", {
  kind: "swapCards",
  a: { kind: "find", query: { name: MOLOID.name } },
  b: { kind: "find", query: { name: GIGANTO.name } },
});
const EVENTS = [REVEAL, SUMMON_GIGANTO, SUMMON_MOLOID, SUMMON_TUNNELER, REVEAL_GIGANTO, CALL_UP, SWAP];

const SCHEME = stubMainScheme({
  id: "tunnels",
  stages: [{ startingThreat: flat(0), targetThreat: flat(99), acceleration: flat(0) }],
});
const MOLE = stubVillain({ id: "mole", stages: [{ hp: flat(40), atk: 0, sch: 0 }] });
const NOISE = stubTreachery({ id: "noise", boostIcons: 0 });
const deps: EngineDeps = depsOf(ONLY_REVEALED, NO_MINIONS, ...EVENTS.map((e) => e.ability));

const of = <T extends GameEvent["type"]>(events: readonly GameEvent[], type: T) =>
  events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);

const instanceOf = (state: GameState, card: CardId): InstanceId => {
  const found = Object.values(state.instances).find((i) => i.cardId === card);
  if (!found) throw new Error(card);
  return found.instanceId;
};

/** Test surgery on the active encounter deck's draw pile (its top is first). */
function withDeck(state: GameState, change: (deck: readonly InstanceId[]) => readonly InstanceId[]): GameState {
  const deckId = activeEncounterDeckId(state);
  const deck = encounterDeckOf(state, deckId);
  return { ...state, encounterDecks: { ...state.encounterDecks, [deckId]: { ...deck, deck: change(deck.deck) } } };
}

/** A game at P1's first turn with Giganto on top of the encounter deck. */
function start(): GameState {
  const state = gameAtFirstTurn({
    cards: [GIGANTO, MOLOID, TUNNELER, NOISE, ...EVENTS.map((e) => e.card)],
    deps,
    villain: MOLE,
    mainScheme: SCHEME,
    encounter: [GIGANTO.id, MOLOID.id, TUNNELER.id, ...copiesOf(NOISE.id, 14)],
    deck: EVENTS.map((e) => e.card.id),
  });
  const giganto = instanceOf(state, GIGANTO.id);
  return withDeck(state, (deck) => [giganto, ...deck.filter((id) => id !== giganto)]);
}

/** Giganto moved out of the encounter deck into the set-aside area (surgery). */
function setAside(state: GameState): GameState {
  const giganto = instanceOf(state, GIGANTO.id);
  const without = withDeck(state, (deck) => deck.filter((id) => id !== giganto));
  return { ...without, encounterSetAside: [...without.encounterSetAside, giganto] };
}

/** Plays `card` from P1's hand for free (an event of this file). */
function playOf(state: GameState, card: CardId, pick?: (state: GameState) => readonly string[]) {
  const given = giveCard(state, P1, card);
  const { session, events } = driveSession(
    startSession(given.state),
    deps,
    [{ type: "playCard", playerId: P1, cardInstanceId: given.id, payment: [], attachToInstanceId: null }],
    pick,
  );
  return { state: session.state, events, session };
}

const expectReplays = (run: ReturnType<typeof playOf>) => {
  const replayed = replay(run.session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(run.state);
};

describe("#1214 a card that cannot enter play unless it is revealed", () => {
  it("revealed from the encounter deck, it enters play engaged with the player revealing it", () => {
    const before = start();
    const giganto = instanceOf(before, GIGANTO.id);
    const run = playOf(before, REVEAL.card.id);
    expect(cardsInPlay(run.state)).toContain(giganto);
    expect(run.state.instances[giganto]?.engagedWith).toBe(P1);
    expect(of(run.events, "putIntoPlayRefused")).toEqual([]);
    expectReplays(run);
  });

  it("put into play by an effect from the encounter deck, it does not: it stays where it was and the log says why", () => {
    const before = start();
    const giganto = instanceOf(before, GIGANTO.id);
    const run = playOf(before, SUMMON_GIGANTO.card.id);
    expect(cardsInPlay(run.state)).not.toContain(giganto);
    expect(locateCard(run.state, giganto)).toEqual(locateCard(before, giganto));
    expect(of(run.events, "putIntoPlayRefused")).toEqual([
      expect.objectContaining({ instanceId: giganto, playerId: P1, reason: "cannotEnterPlay" }),
    ]);
    expectReplays(run);
  });

  it("put into play from the set-aside area, it does not either", () => {
    const before = setAside(start());
    const giganto = instanceOf(before, GIGANTO.id);
    const run = playOf(before, SUMMON_GIGANTO.card.id);
    expect(cardsInPlay(run.state)).not.toContain(giganto);
    expect(run.state.encounterSetAside).toContain(giganto);
    expect(of(run.events, "putIntoPlayRefused")).toHaveLength(1);
  });

  it("a minion without the text is put into play by the same effect", () => {
    const before = start();
    const moloid = instanceOf(before, MOLOID.id);
    const run = playOf(before, SUMMON_MOLOID.card.id);
    expect(cardsInPlay(run.state)).toContain(moloid);
    expect(of(run.events, "putIntoPlayRefused")).toEqual([]);
  });

  it('revealed by card text from the set-aside area, it enters play (RRG 1.8 "Reveal", p. 38: any other game area)', () => {
    const before = setAside(start());
    const giganto = instanceOf(before, GIGANTO.id);
    const run = playOf(before, REVEAL_GIGANTO.card.id);
    expect(cardsInPlay(run.state)).toContain(giganto);
    expect(run.state.instances[giganto]?.engagedWith).toBe(P1);
    expect(of(run.events, "putIntoPlayRefused")).toEqual([]);
    expectReplays(run);
  });

  it("revealed by card text from the encounter discard pile, it enters play", () => {
    const base = start();
    const giganto = instanceOf(base, GIGANTO.id);
    const deckId = activeEncounterDeckId(base);
    const without = withDeck(base, (deck) => deck.filter((id) => id !== giganto));
    const piles = encounterDeckOf(without, deckId);
    const before: GameState = {
      ...without,
      encounterDecks: { ...without.encounterDecks, [deckId]: { ...piles, discard: [giganto, ...piles.discard] } },
    };
    const run = playOf(before, REVEAL_GIGANTO.card.id);
    expect(cardsInPlay(run.state)).toContain(giganto);
    expect(of(run.events, "putIntoPlayRefused")).toEqual([]);
  });

  it("dealt in the villain phase and revealed there, it enters play", () => {
    // Second from the top: the villain's activation takes the top card as its boost card first.
    const base = start();
    const giganto = instanceOf(base, GIGANTO.id);
    const before = withDeck(base, ([top, ...rest]) => [...rest.slice(0, 1), top!, ...rest.slice(1)]);
    const { session, events } = driveSession(startSession(before), deps, [{ type: "endTurn", playerId: P1 }]);
    expect(of(events, "encounterCardDealt").map((e) => e.instanceId)).toContain(giganto);
    expect(cardsInPlay(session.state)).toContain(giganto);
    expect(session.state.instances[giganto]?.engagedWith).toBe(P1);
    expect(of(events, "putIntoPlayRefused")).toEqual([]);
  });

  it("a choice of a minion that can enter play does not offer it", () => {
    const before = start();
    const giganto = instanceOf(before, GIGANTO.id);
    const offered: string[][] = [];
    const run = playOf(before, CALL_UP.card.id, (s) => {
      const options = s.pendingChoice!.options.map((o) => o.optionId as string);
      offered.push(options);
      return [options[0]!];
    });
    expect(offered).toHaveLength(1);
    expect(offered[0]).not.toContain(giganto);
    expect(offered[0]).toContain(instanceOf(before, MOLOID.id));
    expect(cardsInPlay(run.state)).not.toContain(giganto);
    const context = { selfInstanceId: null, controllerId: P1, event: null, bindings: {}, deps };
    expect(matchesQuery(before, giganto, { categories: ["minion"] }, context)).toBe(true);
    expect(matchesQuery(before, giganto, { categories: ["minion"], canEnterPlay: you }, context)).toBe(false);
  });

  it("a swap with a card in play is refused, and the refusal says the card's own reason", () => {
    const engaged = minionEngagedWith(setAside(start()), MOLOID.id);
    const giganto = instanceOf(engaged.state, GIGANTO.id);
    const run = playOf(engaged.state, SWAP.card.id);
    expect(cardsInPlay(run.state)).toContain(engaged.id);
    expect(cardsInPlay(run.state)).not.toContain(giganto);
    expect(run.state.encounterSetAside).toContain(giganto);
    expect(of(run.events, "swapRefused")).toEqual([
      expect.objectContaining({ reason: "cannotEnterPlay", instanceIds: [giganto], exceptRevealed: true }),
    ]);
    expectReplays(run);
  });

  it("the refusals name the card's own reason", () => {
    const before = start();
    const giganto = instanceOf(before, GIGANTO.id);
    expect(enterPlayBarMessage(before, deps, giganto, P1)).toBe(
      `${GIGANTO.name} cannot enter play unless it is revealed`,
    );
    expect(enterPlayBarMessage(before, deps, instanceOf(before, MOLOID.id), P1)).toBeNull();
    const run = playOf(before, SUMMON_GIGANTO.card.id);
    expect(of(run.events, "putIntoPlayRefused")[0]?.exceptRevealed).toBe(true);
  });

  it('a printed "Minions cannot enter play" on a card in the encounter deck does not stop that card (RRG 1.8 p. 4)', () => {
    const before = start();
    const tunneler = instanceOf(before, TUNNELER.id);
    const run = playOf(before, SUMMON_TUNNELER.card.id);
    expect(cardsInPlay(run.state)).toContain(tunneler);
    expect(of(run.events, "putIntoPlayRefused")).toEqual([]);
  });
});
