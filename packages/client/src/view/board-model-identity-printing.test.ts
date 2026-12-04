/** The table draws a seat's identity from the printing it plays (issue #1186): the hero face names the printing. */
import { describe, expect, test } from "vitest";
import type { GameState } from "@mc/engine";
import { cardId } from "@mc/content";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import { faceOf } from "./board-model.js";

async function game(): Promise<GameState> {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "spectrum-leadership" }],
    seed: 5,
  });
  return store.state.game!;
}

describe("faceOf an identity with a printing", () => {
  test("is the hero face naming the printing, only on the hero side and the printed hero form", async () => {
    const state = await game();
    const seat = state.players[0]!;
    const seated: GameState = {
      ...state,
      players: state.players.map((one) => ({ ...one, identityPrinting: cardId("x.t.1g") })),
    };
    const id = seat.identity.instanceId;
    // Spectrum starts in alter-ego form: the alter-ego face never changes.
    expect(faceOf(seated, id)).toEqual({ kind: "alterEgo" });
    const asHero: GameState = {
      ...seated,
      players: seated.players.map((one) => ({ ...one, identity: { ...one.identity, form: "hero", heroFormIndex: 0 } })),
    };
    expect(faceOf(asHero, id)).toEqual({ kind: "hero", printing: "x.t.1g" });
    const plain: GameState = {
      ...asHero,
      players: asHero.players.map(({ identityPrinting: _printing, ...one }) => one),
    };
    expect(faceOf(plain, id)).toEqual({ kind: "hero" });
  });
});
