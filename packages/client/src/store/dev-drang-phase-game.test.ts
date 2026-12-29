import { describe, expect, test } from "vitest";
import { cardsInPlay } from "@mc/engine";
import { LocalEngineHost } from "../engine/local-host.js";
import {
  BADOON_GRUNT,
  BADOON_SENTRY,
  GRASPING_TENDRILS,
  VENOM_SPIDER_SENSE,
  startDrangPhaseDevGame,
} from "./dev-drang-phase-game.js";
import { SessionStore } from "./session-store.js";

describe("the villain phase dev game against Drang (#659)", () => {
  test("Venom has Spider-Sense in play, Grasping Tendrils in hand and both minions engaged", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await startDrangPhaseDevGame(store);
    const game = store.state.game!;
    const me = game.players[0]!;
    const code = (id: string) => game.instances[id]?.cardId as string;
    const played = cardsInPlay(game).map(code);
    expect(me.identity.form).toBe("hero");
    expect(played).toEqual(expect.arrayContaining([VENOM_SPIDER_SENSE, BADOON_GRUNT, BADOON_SENTRY]));
    expect(me.hand.map(code)).toContain(GRASPING_TENDRILS);
  });
});
