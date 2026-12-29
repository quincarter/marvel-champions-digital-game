/**
 * The top card of Doctor Strange's Invocation deck: "Spell Mastery — Action: Exhaust Doctor Strange and pay the cost of
 * the top card of the Invocation deck → resolve the "Special" ability on that card" (09001a) is printed on the identity,
 * and a table of loose cards offers it on that card too (#659).
 */
import { legalActions, type GameState, type PlayerId } from "@mc/engine";
import { beforeAll, describe, expect, test } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { startDevFormDeckGame } from "../store/dev-form-decks-game.js";
import { SessionStore } from "../store/session-store.js";
import { inspectModel } from "./inspect-model.js";

const ACTION = "09001a.spell-mastery";
let hero: GameState;
let alterEgo: GameState;
let me: PlayerId;

const start = async (side: "hero" | "alter-ego"): Promise<GameState> => {
  const store = new SessionStore(new LocalEngineHost());
  await startDevFormDeckGame("strange", side, store);
  return store.state.game!;
};

beforeAll(async () => {
  hero = await start("hero");
  alterEgo = await start("alter-ego");
  me = hero.players[0]!.playerId;
}, 120_000);

const topOf = (game: GameState, looseCards = true) => {
  const top = game.players[0]!.separateDecks["Invocation"]!.deck[0]!;
  const { abilities, status } = inspectModel(game, top, legalActions(game, me, POOL_DEPS), me, POOL_DEPS, {
    looseCards,
  });
  return { abilities, status };
};

describe("the Invocation deck's top card on a table of loose cards", () => {
  test("offers Spell Mastery, used on the identity", () => {
    const { abilities, status } = topOf(hero);
    expect(abilities).toMatchObject([
      { abilityId: ACTION, sourceInstanceId: hero.players[0]!.identity.instanceId, needsPayment: true },
    ]);
    expect(status.playable).toBe(true);
  });

  test("says why not where its cost cannot be paid", () => {
    const { abilities, status } = topOf({ ...hero, players: [{ ...hero.players[0]!, hand: [] }] });
    expect(abilities).toEqual([]);
    expect(status).toMatchObject({ playable: false, message: expect.stringMatching(/Spell Mastery: need 1, paid 0$/) });
  });

  test("says why not while Doctor Strange is exhausted", () => {
    const id = hero.players[0]!.identity.instanceId;
    const spent = { ...hero, instances: { ...hero.instances, [id]: { ...hero.instances[id]!, exhausted: true } } };
    const { abilities, status } = topOf(spent);
    expect(abilities).toEqual([]);
    expect(status).toMatchObject({
      playable: false,
      message: expect.stringMatching(/Spell Mastery: the card is already exhausted$/),
    });
  });

  test("says the Action is on the hero side while Stephen Strange is up", () => {
    const { abilities, status } = topOf(alterEgo);
    expect(abilities).toEqual([]);
    expect(status).toMatchObject({
      playable: false,
      message: "Doctor Strange's Spell Mastery plays this card from the hero side: flip to Doctor Strange to play it.",
    });
  });
});

test("the Classic table keeps Spell Mastery on the identity alone", () => {
  const { abilities, status } = topOf(hero, false);
  expect(abilities).toEqual([]);
  expect(status.message).not.toMatch(/Spell Mastery/);
});
