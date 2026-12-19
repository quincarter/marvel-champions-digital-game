/**
 * Issue #1552, the community pack `mephisto-nep` 1.2.6's new text, on a real Core game (Rhino with Bomb Scare; Spider-Man
 * Justice and Captain Marvel Leadership):
 *
 * - Lilith: "put the top card of the encounter discard pile into play facedown, engaged with you as a Lilin minion"
 *   (`putIntoPlayFacedown(…, { from: "encounterDiscard" })`; Spawn Magic puts 2);
 * - Lilin Army: "When a card is discarded from the top of the encounter deck, put that card into play facedown, engaged
 *   with you as a Lilin minion" (`putIntoPlayFacedown(…, { cards: cards(eventTarget) })`), whose "you" is the player
 *   resolving what discarded the card, else the first player (RRG 1.8 "First Player", p. 19; the event's
 *   `resolvingPlayerId`), and "After a facedown Lilin minion is defeated, place that card at the bottom of the
 *   encounter discard pile" (`CardDestination "encounterDiscardBottom"`).
 *
 * The pack's cards are not here, so test stand-ins rebind Core abilities: Helicarrier's action (01092) is the effect
 * under test, Avengers Mansion's (01091) a constant giving facedown minions 1 base hit point (without one a facedown
 * card is defeated as it enters play), Breakin' & Takin' (01107, put in the villain area) is Lilin Army, Bomb Scare
 * (01109) a forced discard at the villain phase's start that no player resolves, and Hard to Keep Down (01104, a
 * treachery) discards the top encounter card when revealed.
 */

import { cardId } from "@mc/content";
import {
  activeEncounterDeck,
  activeEncounterDeckId,
  type EngineDeps,
  type GameEvent,
  type GameState,
  type InstanceId,
  type PlayerId,
} from "@mc/engine";
import { describe, expect, it, vi } from "vitest";
import { CORE_DEPS } from "../core/index.js";
import { coreScenario } from "../core/setup.js";
import { P1, P2, endTurn, inst, playerOf, startCoreGame, stackEncounterDeck, use } from "../testing/harness.js";
import { driveEvents, encounterCardInVillainArea } from "../testing/staging.js";
import {
  action,
  constant,
  discardTopOfEncounterDeckCost,
  encounterLookDiscardCost,
  forcedInterrupt,
  forcedResponse,
  gets,
  on,
  rule,
  whenRevealed,
} from "./abilities.js";
import {
  cards,
  dealDamage,
  discardEncounterCards,
  discardEncounterUntil,
  draw,
  eachTimeUntil,
  encounterCards,
  findCard,
  instead,
  moveCards,
  putIntoPlayFacedown,
  revealEncounterCard,
  setDefeatDestination,
  topOfDeck,
} from "./effects.js";
import { defineAbilities, validateDefinition } from "./validate.js";
import { chosen, each, eventTarget, query, you } from "./values.js";
import { trait } from "@mc/content";

vi.setConfig({ testTimeout: 120_000 });

const HELICARRIER = "01092";
const HELICARRIER_ACTION = "01092.helicarrier-action";
const MANSION = "01091";
const LILIN_ARMY = "01107";
const NO_PLAYER = "01109";
const TREACHERY = "01104";
const AS_LILIN = { kind: "minion", traits: [trait("LILIN")] } as const;
const FACEDOWN_MINIONS = query("minion", { facedown: true });

/** Test stand-ins shared by every game: facedown minions have 1 base hit point while P1's Avengers Mansion is in play. */
const BASE = defineAbilities({
  "01091.avengers-mansion-action": constant(gets("hp", 1, FACEDOWN_MINIONS, { setBase: true })),
});
const depsWith = (scripts: Record<string, Parameters<typeof defineAbilities>[0][string]>): EngineDeps => ({
  abilities: { ...CORE_DEPS.abilities, ...BASE, ...defineAbilities(scripts) },
});

/** Surgery: `player`'s copy of `code` from their hand, deck or discard straight into their play area. */
function inPlay(state: GameState, player: PlayerId, code: string): { state: GameState; id: InstanceId } {
  const seat = playerOf(state, player);
  const id = [...seat.hand, ...seat.deck, ...seat.discard].find((i) => state.instances[i]?.cardId === cardId(code));
  if (!id) throw new Error(`${player} has no ${code}`);
  const strip = (zone: readonly InstanceId[]) => zone.filter((i) => i !== id);
  return {
    id,
    state: {
      ...state,
      players: state.players.map((p) =>
        p.playerId === player
          ? {
              ...p,
              hand: strip(p.hand),
              deck: strip(p.deck),
              discard: strip(p.discard),
              playArea: [...p.playArea, id],
            }
          : p,
      ),
      instances: { ...state.instances, [id]: { ...inst(state, id), faceup: true, controllerId: player } },
    },
  };
}

/** Surgery: the top `n` cards of the encounter deck onto its discard pile, faceup, the first card on top. */
function encounterDiscardOf(state: GameState, n: number): GameState {
  const piles = activeEncounterDeck(state);
  const moved = piles.deck.slice(0, n);
  return {
    ...state,
    encounterDecks: {
      ...state.encounterDecks,
      [activeEncounterDeckId(state)]: { deck: piles.deck.slice(n), discard: [...moved, ...piles.discard] },
    },
    instances: {
      ...state.instances,
      ...Object.fromEntries(moved.map((id) => [id, { ...inst(state, id), faceup: true }])),
    },
  };
}
const emptyEncounterDiscard = (state: GameState): GameState => ({
  ...state,
  encounterDecks: {
    ...state.encounterDecks,
    [activeEncounterDeckId(state)]: {
      deck: [...activeEncounterDeck(state).discard, ...activeEncounterDeck(state).deck],
      discard: [],
    },
  },
});

/** A two-player game at P1's turn, both Helicarriers and P1's Avengers Mansion in play, `pile` cards in the encounter discard. */
function game(deps: EngineDeps, pile: number, opts: { readonly mansion?: boolean } = {}) {
  const started = startCoreGame(
    coreScenario("rhino", {
      players: [{ starterDeckId: "core-spider-man-justice" }, { starterDeckId: "core-captain-marvel-leadership" }],
      seed: 21,
    }),
    deps,
  );
  const p1 = inPlay(emptyEncounterDiscard(started), P1, HELICARRIER);
  const p2 = inPlay(p1.state, P2, HELICARRIER);
  const mansion = opts.mansion === false ? p2.state : inPlay(p2.state, P1, MANSION).state;
  return { state: encounterDiscardOf(mansion, pile), heli1: p1.id, heli2: p2.id };
}

const putIn = (events: readonly GameEvent[]) =>
  events.filter(
    (e): e is Extract<GameEvent, { type: "cardPutIntoPlayFacedown" }> => e.type === "cardPutIntoPlayFacedown",
  );
const discardPile = (state: GameState) => activeEncounterDeck(state).discard;

describe("putIntoPlayFacedown from the encounter discard pile (Lilith, Spawn Magic)", () => {
  const deps = depsWith({
    [HELICARRIER_ACTION]: action(putIntoPlayFacedown(you, AS_LILIN, 2, { from: "encounterDiscard" })),
  });
  const one = depsWith({
    [HELICARRIER_ACTION]: action(putIntoPlayFacedown(you, AS_LILIN, 1, { from: "encounterDiscard" })),
  });

  it("the top card goes facedown into play, engaged with you, controlled by nobody, still the scenario's", () => {
    const start = game(one, 3);
    const top = discardPile(start.state)[0]!;
    const { state, events } = driveEvents(one, start.state, use(P1, start.heli1, HELICARRIER_ACTION));
    expect(playerOf(state, P1).playArea).toContain(top);
    expect(inst(state, top)).toMatchObject({
      faceup: false,
      engagedWith: P1,
      controllerId: null,
      ownerId: null,
      facedownAs: AS_LILIN,
    });
    expect(discardPile(state)).toEqual(discardPile(start.state).slice(1));
    expect(putIn(events)).toEqual([
      { type: "cardPutIntoPlayFacedown", instanceId: top, playerId: P1, as: "minion", from: "encounterDiscard" },
    ]);
  });

  it("2 cards: the top two, in order", () => {
    const start = game(deps, 3);
    const [first, second] = discardPile(start.state);
    const { state } = driveEvents(deps, start.state, use(P1, start.heli1, HELICARRIER_ACTION));
    for (const id of [first!, second!]) expect(inst(state, id)).toMatchObject({ engagedWith: P1, faceup: false });
    expect(discardPile(state)).toHaveLength(1);
  });

  it("a count above the pile's size stops when it is empty; an empty pile puts nothing in", () => {
    const short = driveEvents(deps, game(deps, 1).state, use(P1, game(deps, 1).heli1, HELICARRIER_ACTION));
    expect(putIn(short.events)).toHaveLength(1);
    expect(discardPile(short.state)).toEqual([]);
    const empty = game(deps, 0);
    const deck = activeEncounterDeck(empty.state).deck;
    const none = driveEvents(deps, empty.state, use(P1, empty.heli1, HELICARRIER_ACTION));
    expect(putIn(none.events)).toEqual([]);
    expect(activeEncounterDeck(none.state).deck).toEqual(deck);
  });

  it("defeated, it is itself again, faceup on top of the encounter discard pile", () => {
    // No Avengers Mansion: no hit points, so the card is defeated as it enters play.
    const start = game(one, 3, { mansion: false });
    const top = discardPile(start.state)[0]!;
    const { state, events } = driveEvents(one, start.state, use(P1, start.heli1, HELICARRIER_ACTION));
    expect(events.some((e) => e.type === "characterDefeated" && e.instanceId === top)).toBe(true);
    expect(discardPile(state)[0]).toBe(top);
    expect(inst(state, top)).toMatchObject({ faceup: true, facedownAs: null, engagedWith: null, ownerId: null });
  });
});

describe("moveCards to 'encounterDiscardBottom' (Lilin Army)", () => {
  const deps = depsWith({
    [HELICARRIER_ACTION]: action(putIntoPlayFacedown(you, AS_LILIN, 1, { from: "encounterDiscard" })),
    "01107.when-revealed": forcedResponse(
      on.defeated(query("minion", { facedown: true })),
      moveCards(cards(eventTarget), "encounterDiscardBottom"),
    ),
  });

  it("a defeated facedown minion is placed at the bottom of the encounter discard pile, not discarded again", () => {
    const start = game(deps, 3, { mansion: false });
    const placed = encounterCardInVillainArea(start.state, LILIN_ARMY);
    const top = discardPile(placed.state)[0]!;
    const { state, events } = driveEvents(deps, placed.state, use(P1, start.heli1, HELICARRIER_ACTION));
    expect(discardPile(state).at(-1)).toBe(top);
    expect(discardPile(state)).toHaveLength(3);
    expect(inst(state, top).faceup).toBe(true);
    const moves = events.filter((e) => e.type === "cardMoved" && e.instanceId === top);
    expect(moves.at(-1)).toMatchObject({ to: { kind: "encounterDiscard" } });
  });

  it("a player card goes to its owner's discard pile instead", () => {
    const own = depsWith({ [HELICARRIER_ACTION]: action(moveCards(topOfDeck(1), "encounterDiscardBottom")) });
    const start = game(own, 2);
    const top = playerOf(start.state, P1).deck[0]!;
    const { state } = driveEvents(own, start.state, use(P1, start.heli1, HELICARRIER_ACTION));
    expect(playerOf(state, P1).deck).not.toContain(top);
    expect(playerOf(state, P1).discard[0]).toBe(top);
    expect(discardPile(state)).toEqual(discardPile(start.state));
  });

  it("a defeated player card given it as its defeat destination goes to its owner's discard pile, not staying in play", () => {
    const BLACK_CAT = "01002";
    const ALLIES_AND_MINIONS = query(["ally", "minion"]);
    // One action defeats both: a facedown minion (1 hit point from Avengers Mansion) and Black Cat.
    const rules = depsWith({
      [HELICARRIER_ACTION]: action(
        putIntoPlayFacedown(you, AS_LILIN, 1, { from: "encounterDiscard" }),
        dealDamage(5, each(ALLIES_AND_MINIONS), { fromAttack: false }),
      ),
      "01107.when-revealed": constant(
        rule({ kind: "defeatDestination", target: ALLIES_AND_MINIONS, to: "encounterDiscardBottom" }),
      ),
    });
    const start = game(rules, 2);
    const minion = discardPile(start.state)[0]!;
    const cat = inPlay(start.state, P1, BLACK_CAT);
    const placed = encounterCardInVillainArea(cat.state, LILIN_ARMY).state;
    const { state, events } = driveEvents(rules, placed, use(P1, start.heli1, HELICARRIER_ACTION));
    expect(events.some((e) => e.type === "characterDefeated" && e.instanceId === cat.id)).toBe(true);
    expect(playerOf(state, P1).playArea).not.toContain(cat.id);
    expect(playerOf(state, P1).discard[0]).toBe(cat.id);
    expect(discardPile(state)).not.toContain(cat.id);
    // The positive control: the encounter minion defeated under the same rule ends at the bottom of the encounter
    // discard pile.
    expect(events.some((e) => e.type === "characterDefeated" && e.instanceId === minion)).toBe(true);
    expect(playerOf(state, P1).playArea).not.toContain(minion);
    expect(discardPile(state)).toEqual([discardPile(start.state)[1], minion]);
  });
});

describe("'encounterDiscardBottom' as a defeat destination and a find's destination", () => {
  it("setDefeatDestination: a defeated encounter minion leaves play, last in the encounter discard pile", () => {
    const deps = depsWith({
      [HELICARRIER_ACTION]: action(putIntoPlayFacedown(you, AS_LILIN, 1, { from: "encounterDiscard" })),
      "01107.when-revealed": forcedInterrupt(
        on.defeated(FACEDOWN_MINIONS),
        setDefeatDestination("encounterDiscardBottom"),
      ),
    });
    // No Avengers Mansion: no hit points, so the card is defeated as it enters play.
    const start = game(deps, 3, { mansion: false });
    const placed = encounterCardInVillainArea(start.state, LILIN_ARMY).state;
    const [top, ...rest] = discardPile(placed);
    const { state, events } = driveEvents(deps, placed, use(P1, start.heli1, HELICARRIER_ACTION));
    expect(events.some((e) => e.type === "characterDefeated" && e.instanceId === top)).toBe(true);
    expect(playerOf(state, P1).playArea).not.toContain(top);
    expect(discardPile(state)).toEqual([...rest, top]);
    expect(inst(state, top!)).toMatchObject({ faceup: true, facedownAs: null, engagedWith: null });
  });

  it("findCard: the found encounter card goes under the encounter discard pile", () => {
    const deps = depsWith({
      [HELICARRIER_ACTION]: action(findCard({ name: "Hard to Keep Down" }, "encounterDiscardBottom")),
    });
    const start = game(deps, 2);
    const before = discardPile(start.state);
    const { state } = driveEvents(deps, start.state, use(P1, start.heli1, HELICARRIER_ACTION));
    const after = discardPile(state);
    expect(after).toHaveLength(3);
    expect(after.slice(0, 2)).toEqual(before);
    const found = after.at(-1)!;
    expect(activeEncounterDeck(start.state).deck).toContain(found);
    expect(activeEncounterDeck(state).deck).not.toContain(found);
    expect(inst(state, found).faceup).toBe(true);
  });
});

describe("putIntoPlayFacedown of the discarded card, and the discard's 'you' (Lilin Army)", () => {
  const ARMY = forcedResponse(
    on.discardedFromEncounterDeck(),
    { limit: { count: 1, period: "round", per: "eventPlayer" } },
    putIntoPlayFacedown(you, AS_LILIN, 1, { from: "encounterDiscard", cards: cards(eventTarget) }),
  );
  const withArmy = (state: GameState) => encounterCardInVillainArea(state, LILIN_ARMY).state;

  it("a player card's discard: that player is 'you', and the limit counts per player", () => {
    const deps = depsWith({ [HELICARRIER_ACTION]: action(discardEncounterCards(2)), "01107.when-revealed": ARMY });
    const start = game(deps, 0);
    const first = driveEvents(deps, withArmy(start.state), use(P1, start.heli1, HELICARRIER_ACTION));
    const second = driveEvents(deps, first.state, endTurn(P1), use(P2, start.heli2, HELICARRIER_ACTION));
    const p1 = putIn(first.events);
    const p2 = putIn(second.events);
    // Two cards discarded each time; the limit lets one in per player this round.
    expect(p1.map((e) => e.playerId)).toEqual([P1]);
    expect(p2.map((e) => e.playerId)).toEqual([P2]);
    // The discarded card itself, not whatever is on the pile when the response resolves.
    const discarded = first.events.filter((e) => e.type === "cardDiscardedFromEncounterDeck") as Extract<
      GameEvent,
      { type: "cardDiscardedFromEncounterDeck" }
    >[];
    expect(discarded).toHaveLength(2);
    expect(p1[0]!.instanceId).toBe(discarded[0]!.instanceId);
    expect(inst(second.state, p1[0]!.instanceId)).toMatchObject({ engagedWith: P1, faceup: false });
  });

  it("a treachery's discard: the revealing player is 'you'", () => {
    const deps = depsWith({
      [HELICARRIER_ACTION]: action(revealEncounterCard(you)),
      "01104.when-revealed": whenRevealed(discardEncounterCards(1)),
      "01107.when-revealed": ARMY,
    });
    const start = game(deps, 0);
    const p2Turn = driveEvents(deps, withArmy(start.state), endTurn(P1)).state;
    const { events } = driveEvents(
      deps,
      stackEncounterDeck(p2Turn, TREACHERY),
      use(P2, start.heli2, HELICARRIER_ACTION),
    );
    expect(putIn(events).map((e) => e.playerId)).toEqual([P2]);
  });

  it("a moveCards from the encounter deck to its discard pile: the player resolving it is 'you'", () => {
    const deps = depsWith({
      [HELICARRIER_ACTION]: action(moveCards(encounterCards(["deck"], undefined, 1), "discard")),
      "01107.when-revealed": ARMY,
    });
    const start = game(deps, 0);
    const p2Turn = driveEvents(deps, withArmy(start.state), endTurn(P1)).state;
    const { events } = driveEvents(deps, p2Turn, use(P2, start.heli2, HELICARRIER_ACTION));
    const discarded = events.find((e) => e.type === "cardDiscardedFromEncounterDeck");
    expect(discarded).toBeDefined();
    expect(putIn(events)).toEqual([expect.objectContaining({ playerId: P2, instanceId: discarded!.instanceId })]);
  });

  it("a look-and-discard cost: the player paying it is 'you'", () => {
    const deps = depsWith({
      [HELICARRIER_ACTION]: action({ cost: encounterLookDiscardCost(2, 1, "picked") }, draw(1)),
      "01107.when-revealed": ARMY,
    });
    const start = game(deps, 0);
    const p2Turn = driveEvents(deps, withArmy(start.state), endTurn(P1)).state;
    const { events } = driveEvents(deps, p2Turn, use(P2, start.heli2, HELICARRIER_ACTION));
    const discarded = events.find((e) => e.type === "cardDiscardedFromEncounterDeck");
    expect(discarded).toBeDefined();
    expect(putIn(events)).toEqual([expect.objectContaining({ playerId: P2, instanceId: discarded!.instanceId })]);
  });

  it("a discard no player resolves: the first player is 'you'", () => {
    const deps = depsWith({
      "01109.when-revealed": forcedInterrupt(on.phaseBeginning("villain"), discardEncounterCards(1)),
      "01107.when-revealed": ARMY,
    });
    const start = game(deps, 0);
    const armed = encounterCardInVillainArea(withArmy(start.state), NO_PLAYER).state;
    const { events } = driveEvents(deps, armed, endTurn(P1), endTurn(P2));
    const discarded = events.find((e) => e.type === "cardDiscardedFromEncounterDeck");
    expect(discarded).toBeDefined();
    expect(putIn(events)[0]).toMatchObject({ playerId: armed.firstPlayerId, instanceId: discarded!.instanceId });
  });
});

describe("the interrupt before a card is discarded from the top of the encounter deck (Lilin Army as printed)", () => {
  // "Forced Interrupt: When a card is discarded from the top of the encounter deck, put that card into play facedown,
  // engaged with you as a Lilin minion. (Limit once per player per round.)"
  const armyOn = (card: Parameters<typeof on.wouldBeDiscardedFromEncounterDeck>[0] = {}) =>
    forcedInterrupt(
      on.wouldBeDiscardedFromEncounterDeck(card),
      { limit: { count: 1, period: "round", per: "eventPlayer" } },
      instead(putIntoPlayFacedown(you, AS_LILIN, 1, { cards: cards(eventTarget) })),
    );
  const ARMY = armyOn();
  const withArmy = (state: GameState) => encounterCardInVillainArea(state, LILIN_ARMY).state;
  const deckOf = (state: GameState) => activeEncounterDeck(state).deck;
  const discardedEvents = (events: readonly GameEvent[]) =>
    events
      .filter((e) => e.type === "cardDiscardedFromEncounterDeck")
      .map((e) => (e as { instanceId: InstanceId }).instanceId);

  it("replaces the discard: the card enters play facedown and is never discarded; 'discard 2' takes no extra card", () => {
    const deps = depsWith({
      [HELICARRIER_ACTION]: action(discardEncounterCards(2, { bind: "gone" })),
      "01107.when-revealed": ARMY,
      // A response to the discards (Bomb Scare's stand-in, put in play below), so each one is announced.
      "01109.when-revealed": forcedResponse(on.discardedFromEncounterDeck(), draw(1)),
    });
    const start = game(deps, 0);
    const armed = encounterCardInVillainArea(withArmy(start.state), NO_PLAYER).state;
    const [first, second, third] = deckOf(armed);
    const { state, events } = driveEvents(deps, armed, use(P1, start.heli1, HELICARRIER_ACTION));
    expect(putIn(events)).toEqual([expect.objectContaining({ instanceId: first, playerId: P1 })]);
    expect(inst(state, first!)).toMatchObject({ faceup: false, engagedWith: P1, facedownAs: AS_LILIN });
    // Only the second card was discarded: the first was replaced, and no third card makes up the count.
    expect(discardPile(state)).toEqual([second]);
    expect(discardedEvents(events)).toEqual([second]);
    expect(deckOf(state)[0]).toBe(third);
  });

  it("the limit is per player: P1's second card is discarded, and P2's own discard is replaced again this round", () => {
    const deps = depsWith({
      [HELICARRIER_ACTION]: action(discardEncounterCards(2)),
      "01107.when-revealed": ARMY,
    });
    const start = game(deps, 0);
    const armed = withArmy(start.state);
    const p1 = driveEvents(deps, armed, use(P1, start.heli1, HELICARRIER_ACTION));
    const [, , p2First, p2Second] = deckOf(armed);
    const p2 = driveEvents(deps, p1.state, endTurn(P1), use(P2, start.heli2, HELICARRIER_ACTION));
    expect(putIn(p2.events)).toEqual([expect.objectContaining({ instanceId: p2First, playerId: P2 })]);
    expect(discardPile(p2.state)[0]).toBe(p2Second);
  });

  it("'discard until' skips a replaced match and keeps discarding to the next one", () => {
    const minion = query("minion");
    const deps = depsWith({
      [HELICARRIER_ACTION]: action(
        discardEncounterUntil(minion, "found"),
        moveCards(cards(chosen("found")), "encounterDiscardBottom"),
      ),
      // Only minions are taken, so the cards before the first minion are discarded and the search reaches it.
      "01107.when-revealed": armyOn(minion),
    });
    const start = game(deps, 0);
    const armed = withArmy(start.state);
    const deck = deckOf(armed);
    const isMinion = (id: InstanceId) => armed.cardPool[inst(armed, id).cardId]?.type === "minion";
    const minions = deck.filter(isMinion);
    expect(minions.length).toBeGreaterThanOrEqual(2);
    const [taken, found] = minions;
    const { state, events } = driveEvents(deps, armed, use(P1, start.heli1, HELICARRIER_ACTION));
    expect(putIn(events)).toEqual([expect.objectContaining({ instanceId: taken })]);
    // The match is the second minion: the bound card the next effect moves under the pile.
    expect(discardPile(state).at(-1)).toBe(found);
    const upToFound = deck.slice(0, deck.indexOf(found!) + 1).filter((id) => id !== taken);
    expect(new Set(discardPile(state))).toEqual(new Set(upToFound));
    expect(deckOf(state)[0]).toBe(deck[deck.indexOf(found!) + 1]);
  });

  it("the responses to the effect's discards wait for all of them, a window in between included (RRG 1.8 p. 16)", () => {
    const minion = query("minion");
    const deps = depsWith({
      [HELICARRIER_ACTION]: action(discardEncounterCards(3)),
      "01107.when-revealed": armyOn(minion),
      "01109.when-revealed": forcedResponse(on.discardedFromEncounterDeck(), draw(1)),
    });
    const start = game(deps, 0);
    const armed = encounterCardInVillainArea(withArmy(start.state), NO_PLAYER).state;
    const deck = deckOf(armed);
    const isMinion = (id: InstanceId) => armed.cardPool[inst(armed, id).cardId]?.type === "minion";
    const [a, c] = deck.filter((id) => !isMinion(id));
    const b = deck.find(isMinion)!;
    // Surgery: a minion between two other cards on top of the deck.
    const order = [a!, b, c!, ...deck.filter((id) => id !== a && id !== b && id !== c)];
    const stacked = {
      ...armed,
      encounterDecks: {
        ...armed.encounterDecks,
        [activeEncounterDeckId(armed)]: { ...activeEncounterDeck(armed), deck: order },
      },
    };
    const { state, events } = driveEvents(deps, stacked, use(P1, start.heli1, HELICARRIER_ACTION));
    expect(putIn(events)).toEqual([expect.objectContaining({ instanceId: b })]);
    expect(discardedEvents(events)).toEqual([a, c]);
    const lastDiscard = events.findLastIndex((e) => e.type === "cardDiscardedFromEncounterDeck");
    const firstResponse = events.findIndex(
      (e) => e.type === "triggerEvent" && e.event.kind === "cardDiscardedFromDeck",
    );
    expect(firstResponse).toBeGreaterThan(lastDiscard);
    expect(new Set(discardPile(state))).toEqual(new Set([a, c]));
  });

  it("a replaced last card does not end the discard: the deck resets and the rest come off the new deck (Jan 24, 2025 ruling #69)", () => {
    const deps = depsWith({
      [HELICARRIER_ACTION]: action(discardEncounterCards(3)),
      "01107.when-revealed": ARMY,
    });
    const start = game(deps, 0);
    const armed = withArmy(start.state);
    const deck = deckOf(armed);
    // Surgery: every card but the top one is in the discard pile.
    const last = deck[0]!;
    const oneLeft = {
      ...armed,
      encounterDecks: {
        ...armed.encounterDecks,
        [activeEncounterDeckId(armed)]: { deck: [last], discard: deck.slice(1) },
      },
    };
    const { state, events } = driveEvents(deps, oneLeft, use(P1, start.heli1, HELICARRIER_ACTION));
    expect(putIn(events)).toEqual([expect.objectContaining({ instanceId: last })]);
    // The army's limit is spent, so the 2 cards left of the 3 are discarded from the reset deck.
    expect(discardPile(state)).toHaveLength(2);
    expect(new Set([...deckOf(state), ...discardPile(state)])).toEqual(new Set(deck.slice(1)));
  });

  it("a cost's discard is not interrupted (RRG 1.8 'Cost', p. 13)", () => {
    const deps = depsWith({
      [HELICARRIER_ACTION]: action({ cost: discardTopOfEncounterDeckCost("paid", 1) }, draw(1)),
      "01107.when-revealed": ARMY,
    });
    const start = game(deps, 0);
    const armed = withArmy(start.state);
    const top = deckOf(armed)[0];
    const { state, events } = driveEvents(deps, armed, use(P1, start.heli1, HELICARRIER_ACTION));
    expect(putIn(events)).toEqual([]);
    expect(discardPile(state)).toEqual([top]);
  });

  it('a lasting "each time" effect on the window is refused: only abilities open it', () => {
    const lasting = action(eachTimeUntil("endOfRound", on.wouldBeDiscardedFromEncounterDeck(), draw(1)));
    expect(validateDefinition(lasting).join("\n")).toMatch(
      /lasting "each time" effect cannot hear encounterCardBeingDiscarded/,
    );
  });

  it("with no ability that hears it, the discard plays out exactly as before: same events, same piles", () => {
    const effect = action(discardEncounterCards(3, { bind: "gone" }));
    const plain = depsWith({ [HELICARRIER_ACTION]: effect });
    // A listener that hears no card: the card-by-card path runs, and announces nothing.
    const deaf = depsWith({ [HELICARRIER_ACTION]: effect, "01107.when-revealed": armyOn({ name: "No Such Card" }) });
    const run = (deps: EngineDeps) => {
      const start = game(deps, 0);
      return driveEvents(deps, withArmy(start.state), use(P1, start.heli1, HELICARRIER_ACTION));
    };
    const a = run(plain);
    const b = run(deaf);
    expect(b.events).toEqual(a.events);
    expect(b.state.encounterDecks).toEqual(a.state.encounterDecks);
    expect(b.state.rng).toEqual(a.state.rng);
    expect(a.events.some((e) => e.type === "triggerEvent" && e.event.kind === "encounterCardBeingDiscarded")).toBe(
      false,
    );
  });

  it("putIntoPlayFacedown of a named card skips one no longer where the effect takes it from", () => {
    const deps = depsWith({
      [HELICARRIER_ACTION]: action(
        // The top card of the encounter deck, named, with no window open: not in the encounter discard pile.
        putIntoPlayFacedown(you, AS_LILIN, 1, {
          from: "encounterDiscard",
          cards: encounterCards(["deck"], undefined, 1),
        }),
      ),
    });
    const start = game(deps, 2);
    const { state, events } = driveEvents(deps, start.state, use(P1, start.heli1, HELICARRIER_ACTION));
    expect(putIn(events)).toEqual([]);
    expect(deckOf(state)).toEqual(deckOf(start.state));
    const fromPile = depsWith({
      [HELICARRIER_ACTION]: action(
        putIntoPlayFacedown(you, AS_LILIN, 1, {
          from: "encounterDiscard",
          cards: encounterCards(["discard"], undefined, 1),
        }),
      ),
    });
    const ok = game(fromPile, 2);
    const top = discardPile(ok.state)[0];
    const put = driveEvents(fromPile, ok.state, use(P1, ok.heli1, HELICARRIER_ACTION));
    expect(putIn(put.events)).toEqual([expect.objectContaining({ instanceId: top })]);
  });
});
