/** Issue #1135: a card in play that shares its title with another is named with its subtitle. */
import type { AnyCard } from "@mc/content";
import type { GameState, InstanceId } from "@mc/engine";
import { describe, expect, test } from "vitest";
import { POOL_CARDS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import { cardName, optionLabelOf } from "./names.js";

async function table(deck = "core-spider-man-justice"): Promise<GameState> {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: deck }],
    seed: 7,
  });
  return store.state.game!;
}

/** Puts a copy of `code` into p1's play area (test-only surgery), reusing a hand card's instance shape. */
function inPlay(game: GameState, code: string): { state: GameState; id: InstanceId } {
  const card = POOL_CARDS.find((c: AnyCard) => c.id === code);
  const seat = game.players[0]!;
  const id = seat.hand[0]!;
  const pool = card ? { ...game.cardPool, [card.id]: card } : game.cardPool;
  return {
    id,
    state: {
      ...game,
      cardPool: pool,
      instances: { ...game.instances, [id]: { ...game.instances[id]!, cardId: code as never, faceup: true } },
      // The identity on its hero side, where its name is the ally's title.
      players: [
        {
          ...seat,
          identity: { ...seat.identity, form: "hero" },
          hand: seat.hand.slice(1),
          playArea: [...seat.playArea, id],
        },
        ...game.players.slice(1),
      ],
    },
  };
}

describe("same-name cards in play", () => {
  test("Otto Octavius's Spider-Man ally beside the Spider-Man hero reads with its subtitle", async () => {
    const { state, id } = inPlay(await table(), "31022");
    expect(cardName(state, id)).toBe("Spider-Man (Otto Octavius)");
    const option = { label: "Spider-Man", ref: { kind: "card", instanceId: id } };
    expect(optionLabelOf(state, option)).toBe("Spider-Man (Otto Octavius)");
  });

  test("with no other card of that title in play, the ally keeps its plain name", async () => {
    const { state, id } = inPlay(await table("core-she-hulk-aggression"), "31022");
    expect(cardName(state, id)).toBe("Spider-Man");
  });
});
