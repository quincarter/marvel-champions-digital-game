import { cardId } from "@mc/content";
import { locateCard, type GameEvent, type GameState, type InstanceId, type PlayerId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import {
  identityOf,
  inst,
  mainThreat,
  P1,
  P2,
  patchInstance,
  picking,
  playerOf,
  runWith,
  settle,
  use,
} from "../../testing/harness.js";
import { driveEvents, withDamage, withForm } from "../../testing/staging.js";
import { wave3Scenario } from "../setup.js";
import { startWave3Game, WAVE3_DEPS } from "../testing.js";

/**
 * Infiltrate the Museum: a player is eliminated. RRG 1.8 "Player Elimination" (p. 34) steps 3-4 place their cards from
 * play into discard piles before step 5 removes them, so Collector I-III's Forced Interrupt (16070-16072) puts those
 * into The Collection instead (MC16 FAQ p. 21: any card in play that would be placed into a discard pile). Cards that
 * are not in play (hand, deck) go to the discard pile as they always do.
 */

const [FERTILE_GROUND, STARHAWK, DAUNTLESS, LASHING_VINES] = ["16007", "16012", "16016", "16009"];
const BUG = "16040"; // Rocket's ally
const BATTERY_PACK = "16034"; // Rocket's upgrade
const GHOST = "16135";
const WILT = "16025"; // Groot's obligation
const OBEDIENCE_POTION = "16123"; // "Attach to your identity."

const game = (scenario = "infiltrate-the-museum", players = 2): GameState =>
  startWave3Game(
    wave3Scenario(scenario, {
      players: [{ starterDeckId: "groot-protection" }, { starterDeckId: "rocket-raccoon-aggression" }].slice(
        0,
        players,
      ),
      seed: 2026,
    }),
  );

const collection = (state: GameState): readonly InstanceId[] => state.scenarioAreas?.["The Collection"] ?? [];

/** Takes a copy of `code` out of `player`'s hand or deck, under their control and faceup, in no zone yet. */
function taken(state: GameState, player: PlayerId, code: string): readonly [GameState, InstanceId] {
  const seat = playerOf(state, player);
  const id = [...seat.hand, ...seat.deck].find((card) => inst(state, card).cardId === cardId(code));
  if (!id) throw new Error(`${player} has no ${code} in hand or deck`);
  const players = state.players.map((p) =>
    p.playerId === player ? { ...p, hand: p.hand.filter((c) => c !== id), deck: p.deck.filter((c) => c !== id) } : p,
  );
  return [patchInstance({ ...state, players }, id, { controllerId: player, faceup: true }), id];
}

function inPlay(state: GameState, player: PlayerId, code: string): readonly [GameState, InstanceId] {
  const [without, id] = taken(state, player, code);
  const players = without.players.map((p) => (p.playerId === player ? { ...p, playArea: [...p.playArea, id] } : p));
  return [{ ...without, players }, id];
}

/** Takes a copy of `code` out of the encounter deck, faceup, in no zone yet. */
function fromEncounterDeck(state: GameState, code: string): readonly [GameState, InstanceId] {
  const encounterDecks = Object.fromEntries(
    Object.entries(state.encounterDecks).map(([deckId, piles]) => [deckId, { ...piles, deck: [...piles.deck] }]),
  );
  for (const piles of Object.values(encounterDecks)) {
    const at = piles.deck.findIndex((id) => inst(state, id).cardId === cardId(code));
    if (at < 0) continue;
    const [id] = piles.deck.splice(at, 1);
    return [patchInstance({ ...state, encounterDecks }, id!, { faceup: true }), id!];
  }
  throw new Error(`no ${code} in the encounter deck`);
}

function attached(state: GameState, player: PlayerId, code: string, host: InstanceId) {
  const [without, id] = taken(state, player, code);
  const onHost = patchInstance(without, host, { attachments: [...inst(without, host).attachments, id] });
  return [patchInstance(onHost, id, { attachedTo: host }), id] as const;
}

/** P1's support, ally and upgrade in play. */
function withThreeInPlay(start: GameState): { readonly state: GameState; readonly ids: readonly InstanceId[] } {
  let state = start;
  const ids = [FERTILE_GROUND!, STARHAWK!, DAUNTLESS!].map((code) => {
    const [next, id] = inPlay(state, P1, code);
    state = next;
    return id;
  });
  return { state, ids };
}

/** P1's hero has no hit points left: the damage of their own attack is swept, and they are eliminated on their turn. */
function eliminateP1(state: GameState) {
  const spent = withDamage(withForm(state, { heroForm: 0 }), identityOf(state, P1), 99);
  const { state: after, events } = driveEvents(WAVE3_DEPS, spent, {
    type: "basicAttack",
    playerId: P1,
    attackerInstanceId: identityOf(spent, P1),
    targetInstanceId: spent.villains[0]!.instanceId,
  });
  expect(playerOf(after, P1).eliminated).toBe(true);
  return { after, events };
}

const redirectedOf = (events: readonly GameEvent[]) =>
  events.flatMap((e) => (e.type === "discardRedirected" ? [e.instanceId] : []));

/** The state with The Collection filled to `count` cards from P1's deck, whose own cards do not matter here. */
function filledTo(state: GameState, count: number): GameState {
  const more = playerOf(state, P1).deck.slice(0, count - collection(state).length);
  return {
    ...state,
    players: state.players.map((p) =>
      p.playerId === P1 ? { ...p, deck: p.deck.filter((id) => !more.includes(id)) } : p,
    ),
    scenarioAreas: { ...state.scenarioAreas, "The Collection": [...collection(state), ...more] },
  };
}

describe("Infiltrate the Museum: an eliminated player's cards (RRG 1.8 p. 34, MC16 FAQ p. 21)", () => {
  it("their support, ally and upgrade go into The Collection; their hand, deck and identity do not", () => {
    const { state, ids } = withThreeInPlay(game());
    const before = collection(state);
    const outOfPlay = [...playerOf(state, P1).hand, ...playerOf(state, P1).deck];
    const { after, events } = eliminateP1(state);
    expect([...collection(after)].sort()).toEqual([...before, ...ids].sort());
    for (const id of ids) expect(inst(after, id)).toMatchObject({ ownerId: P1, faceup: true });
    expect([...redirectedOf(events)].sort()).toEqual([...ids].sort());
    expect([...playerOf(after, P1).discard].sort()).toEqual([...outOfPlay].sort());
    expect(after.outcome).toBeNull();
  });

  it("an upgrade on their ally, and their upgrade on another player's ally, each go there once", () => {
    const [state, starhawk] = inPlay(game(), P1, STARHAWK!);
    const [withBug, bug] = inPlay(state, P2, BUG);
    const [onOwn, own] = attached(withBug, P1, LASHING_VINES!, starhawk);
    const [onOther, other] = attached(onOwn, P1, DAUNTLESS!, bug);
    const { after, events } = eliminateP1(onOther);
    expect([...redirectedOf(events)].sort()).toEqual([starhawk, own, other].sort());
    expect(collection(after)).toEqual(expect.arrayContaining([starhawk, own, other]));
    expect(inst(after, bug).attachments).toEqual([]);
    expect(locateCard(after, bug)).toEqual({ kind: "playArea", playerId: P2 });
  });

  it("step 3: an attachment on their identity, an obligation and another player's card in their play area go there", () => {
    const identity = identityOf(game(), P1);
    const [withPotion, potion] = fromEncounterDeck(game(), OBEDIENCE_POTION);
    const onHero = patchInstance(patchInstance(withPotion, potion, { attachedTo: identity }), identity, {
      attachments: [potion],
    });
    const [withWilt, wilt] = fromEncounterDeck(onHero, WILT);
    const [withPack, pack] = taken(withWilt, P2, BATTERY_PACK);
    const state = patchInstance(
      {
        ...withPack,
        players: withPack.players.map((p) => (p.playerId === P1 ? { ...p, playArea: [...p.playArea, wilt, pack] } : p)),
      },
      pack,
      { controllerId: P1 },
    );
    const { after, events } = eliminateP1(state);
    expect([...redirectedOf(events)].sort()).toEqual([potion, wilt, pack].sort());
    expect(collection(after)).toEqual(expect.arrayContaining([potion, wilt, pack]));
    expect(inst(after, pack).ownerId).toBe(P2);
  });

  it('a card tucked under theirs is not in play (RRG 1.8 "Tuck", p. 45): it goes to its owner\'s discard pile', () => {
    const [withAlly, starhawk] = inPlay(game(), P1, STARHAWK!);
    const [withPack, pack] = taken(withAlly, P2, BATTERY_PACK);
    const { after, events } = eliminateP1(patchInstance(withPack, starhawk, { tucked: [pack] }));
    expect(redirectedOf(events)).toEqual([starhawk]);
    expect(playerOf(after, P2).discard).toContain(pack);
    expect(inst(after, starhawk).tucked).toEqual([]);
  });

  it("their card already there stays; discarded later by The Grand Collection 1B, it is removed from the game (p. 31)", () => {
    const start = game();
    const theirs = collection(start).find((id) => inst(start, id).ownerId === P1)!;
    const { after } = eliminateP1(start);
    expect(collection(after)).toEqual(collection(start));
    const discarded = settle(
      runWith(
        WAVE3_DEPS,
        withForm(after, { heroForm: 0 }, P2),
        use(P2, after.mainScheme.instanceId, "16073b.the-grand-collection-action", [], undefined, { branch: 0 }),
      ),
      picking(theirs),
      undefined,
      WAVE3_DEPS,
    );
    expect(collection(discarded)).not.toContain(theirs);
    expect(discarded.removedFromGame).toContain(theirs);
  });

  it("a minion engaged with them engages the next player instead (step 2)", () => {
    const [start, ghost] = fromEncounterDeck(game(), GHOST);
    const state = patchInstance(
      {
        ...start,
        players: start.players.map((p) => (p.playerId === P1 ? { ...p, playArea: [...p.playArea, ghost] } : p)),
      },
      ghost,
      { engagedWith: P1 },
    );
    const { after } = eliminateP1(state);
    expect(locateCard(after, ghost)).toEqual({ kind: "playArea", playerId: P2 });
    expect(collection(after)).toEqual(collection(state));
  });

  it("Collector III (16072) also places 1 threat on the main scheme for each of them", () => {
    const { state, ids } = withThreeInPlay(game());
    const atIII = { ...state, villains: state.villains.map((v) => ({ ...v, stageIndex: 2 })) };
    const { after } = eliminateP1(atIII);
    expect(collection(after)).toEqual(expect.arrayContaining([...ids]));
    expect(mainThreat(after)).toBe(mainThreat(atIII) + ids.length);
  });

  it("the limit is still 5 for each player who started: 1 card short of it nothing happens, at it the game is lost", () => {
    const { state } = withThreeInPlay(game());
    expect(eliminateP1(filledTo(state, 6)).after.outcome).toBeNull();

    const { after, events } = eliminateP1(filledTo(state, 7));
    expect(collection(after)).toHaveLength(10);
    expect(after.outcome).toMatchObject({
      result: "loss",
      reason: "cardAbility",
      sourceInstanceId: after.mainScheme.instanceId,
    });
    // The elimination finished first: nothing of theirs is left, and it is logged before the game's end.
    expect(playerOf(after, P1)).toMatchObject({ hand: [], deck: [], playArea: [] });
    const types = events.map((e) => e.type);
    expect(types.indexOf("playerEliminated")).toBeGreaterThan(-1);
    expect(types.indexOf("playerEliminated")).toBeLessThan(types.indexOf("gameEnded"));
  });

  it("the last player eliminated loses the game by that, even as their cards reach the limit", () => {
    const { state } = withThreeInPlay(game("infiltrate-the-museum", 1));
    const { after, events } = eliminateP1(filledTo(state, 4));
    expect(after.outcome).toMatchObject({ result: "loss", reason: "allPlayersDefeated" });
    expect(events.filter((e) => e.type === "gameEnded")).toHaveLength(1);
  });

  it("another scenario: the same cards go to their owner's discard pile", () => {
    const { state, ids } = withThreeInPlay(game("brotherhood-of-badoon"));
    const { after, events } = eliminateP1(state);
    expect(playerOf(after, P1).discard).toEqual(expect.arrayContaining([...ids]));
    expect(redirectedOf(events)).toEqual([]);
    expect(events.some((e) => e.type === "cardDiscardedFromPlay")).toBe(false);
  });
});
