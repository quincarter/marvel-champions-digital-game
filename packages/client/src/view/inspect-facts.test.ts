import { PLAYABLE_CARDS } from "@mc/content";
import { applyCommand, cardsInPlay, legalActions, type Command, type GameState, type InstanceId } from "@mc/engine";
import { afterEach, describe, expect, test } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { cardOutcomesOf } from "../engine/card-outcomes.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { nextTurn } from "../store/dev-game-steps.js";
import { putInPlay } from "../store/dev-play-area-full-game.js";
import { SessionStore } from "../store/session-store.js";
import { inspectFactsOf, playEntryOf } from "./inspect-facts.js";
import { inspectModel } from "./inspect-model.js";

/** Spider-Man against Rhino, at his first turn. */
async function firstTurn(): Promise<GameState> {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "core-spider-man-justice" }],
    seed: 7,
  });
  await nextTurn(store);
  return store.state.game!;
}

const player = (state: GameState) => state.players[0]!;

/** `state` with the player's first hand cards made into `codes`. */
function inHand(state: GameState, codes: readonly string[]): GameState {
  const cards = Object.fromEntries(codes.map((code) => [code, PLAYABLE_CARDS.find((c) => c.id === code)!]));
  const hand = player(state).hand;
  return {
    ...state,
    cardPool: { ...state.cardPool, ...cards },
    instances: {
      ...state.instances,
      ...Object.fromEntries(codes.map((code, i) => [hand[i]!, { ...state.instances[hand[i]!]!, cardId: code }])),
    },
  } as GameState;
}

/** As a hero: the engine's own form change. */
function asHero(state: GameState): GameState {
  const result = applyCommand(state, { type: "changeForm", playerId: player(state).playerId } as Command, POOL_DEPS);
  if (!result.ok) throw new Error("could not change form");
  return result.state;
}

/** `state` with a minion of the encounter deck engaged with the player, with `patch` on it. */
function withMinion(state: GameState, code: string, patch: object = {}): [GameState, InstanceId] {
  const [deckId, pile] = Object.entries(state.encounterDecks)[0]!;
  const id = pile.deck[0]!;
  const card = PLAYABLE_CARDS.find((c) => c.id === code)!;
  const seat = player(state);
  return [
    {
      ...state,
      cardPool: { ...state.cardPool, [code]: card },
      encounterDecks: { ...state.encounterDecks, [deckId]: { ...pile, deck: pile.deck.slice(1) } },
      players: [{ ...seat, playArea: [...seat.playArea, id] }, ...state.players.slice(1)],
      instances: {
        ...state.instances,
        [id]: { ...state.instances[id]!, cardId: card.id, faceup: true, engagedWith: seat.playerId, ...patch },
      },
    },
    id,
  ];
}

const code = (name: string): string => PLAYABLE_CARDS.find((c) => c.name === name)!.id;

function factsFor(state: GameState, instanceId: InstanceId) {
  const viewerId = player(state).playerId;
  const legal = legalActions(state, viewerId, POOL_DEPS);
  const entry = playEntryOf(legal, instanceId);
  const outcomes = entry ? cardOutcomesOf(state, entry.example, POOL_DEPS) : null;
  const model = inspectModel(state, instanceId, legal, viewerId, POOL_DEPS)!;
  return { facts: inspectFactsOf({ state, deps: POOL_DEPS, model, instanceId, viewerId, legal, outcomes }), outcomes };
}

const lineOf = (facts: ReturnType<typeof factsFor>["facts"], lead: string) =>
  facts.lines.find((line) => line.lead.startsWith(lead));

afterEach(useEnglish);

describe("Inspect's Right now facts", () => {
  const KICK = "01005";

  test("an attack that can be played says so, how to pay, and who it can hit", async () => {
    const state = asHero(inHand(await firstTurn(), [KICK]));
    const kick = player(state).hand[0]!;
    const { facts } = factsFor(state, kick);
    expect(facts.now).toEqual({ tone: "yes", text: "You can play this now. Pay 3 from your hand." });
    expect(lineOf(facts, "Can hit")?.text).toBe("Rhino");
    expect(facts.words.map((word) => word.label)).toContain("(attack)");
    expect(lineOf(facts, "Traits")?.text).toBe("Aerial, Attack, Superpower");
  });

  test("Guard keeps the villain out, and the guard card is one that matters", async () => {
    const [state, mercenary] = withMinion(asHero(inHand(await firstTurn(), [KICK])), code("Hydra Mercenary"));
    const { facts } = factsFor(state, player(state).hand[0]!);
    expect(lineOf(facts, "Can hit")?.text).toBe("Hydra Mercenary");
    expect(lineOf(facts, "Not Rhino")?.text).toBe("Hydra Mercenary has Guard, so Rhino cannot be attacked yet.");
    expect(facts.cards).toContain(mercenary);
    expect(facts.words.map((word) => word.id)).toContain("guard");
  });

  test("a Tough enemy is said to swallow the damage, and only that enemy", async () => {
    const base = asHero(inHand(await firstTurn(), [KICK]));
    const [state, sandman] = withMinion(base, code("Sandman"), {
      statuses: { tough: true, stunned: false, confused: false },
    });
    const { facts, outcomes } = factsFor(state, player(state).hand[0]!);
    expect(outcomes?.tough).toEqual([{ instanceId: sandman, amount: 8 }]);
    expect(lineOf(facts, "Against Sandman")?.text).toContain("8");
    expect(facts.lines.filter((line) => line.lead.startsWith("Against"))).toHaveLength(1);
  });

  test("a card in play that can pay is named with the hand", async () => {
    const shooter = code("Web-Shooter");
    const state = asHero(putInPlay(inHand(await firstTurn(), [KICK]), [shooter]));
    const webShooter = cardsInPlay(state).find((id) => state.instances[id]!.cardId === shooter)!;
    const ready = {
      ...state,
      instances: {
        ...state.instances,
        [webShooter]: { ...state.instances[webShooter]!, exhausted: false, counters: { web: 3 } },
      },
    } as GameState;
    const { facts, outcomes } = factsFor(ready, player(ready).hand[0]!);
    expect(outcomes?.pay).toEqual({ hand: true, inPlay: [webShooter] });
    expect(facts.now?.text).toBe("You can play this now. Pay 3 from your hand and your Web-Shooter.");
    expect(facts.cards).toContain(webShooter);
  });

  test("a hero card in alter-ego form says it cannot be played and why, and claims no target", async () => {
    const state = inHand(await firstTurn(), [KICK]);
    const { facts, outcomes } = factsFor(state, player(state).hand[0]!);
    expect(outcomes).toBeNull();
    expect(facts.now?.tone).toBe("no");
    expect(facts.now?.text).toMatch(/^You can't play this now\. Only usable in hero form/);
    expect(lineOf(facts, "Can hit")).toBeUndefined();
    expect(lineOf(facts, "Not ")).toBeUndefined();
  });

  test("an identity's own resource is named as its ability, not as a card of yours", async () => {
    const state = inHand(await firstTurn(), [code("Helicarrier")]);
    const { facts, outcomes } = factsFor(state, player(state).hand[0]!);
    expect(outcomes?.pay?.inPlay).toEqual([player(state).identity.instanceId]);
    expect(facts.now?.text).toBe("You can play this now. Pay 3 from your hand and your identity's ability.");
  });

  test("nothing is worked out about a facedown card", async () => {
    const state = asHero(await firstTurn());
    const hidden = Object.values(state.encounterDecks)[0]!.deck[0]!;
    const { facts } = factsFor(state, hidden);
    expect(facts).toEqual({ now: null, lines: [], words: [], cards: [] });
  });

  test("speaks Spanish", async () => {
    const [state] = withMinion(asHero(inHand(await firstTurn(), [KICK])), code("Hydra Mercenary"));
    useSpanish();
    const { facts } = factsFor(state, player(state).hand[0]!);
    expect(facts.now?.text).not.toContain("You can");
    expect(facts.lines.map((line) => line.lead).join(" ")).not.toContain("Can hit");
  });
});
