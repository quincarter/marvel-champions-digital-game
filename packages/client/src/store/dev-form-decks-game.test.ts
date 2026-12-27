import { describe, expect, it } from "vitest";
import { LocalEngineHost } from "../engine/local-host.js";
import { FORM_DECK_HEROES, startDevFormDeckGame, type FormDeckHero } from "./dev-form-decks-game.js";
import { SessionStore } from "./session-store.js";

describe("the forms and extra decks dev games", () => {
  it.each(Object.keys(FORM_DECK_HEROES) as FormDeckHero[])(
    "%s reaches a hero-form turn",
    async (hero) => {
      const store = new SessionStore(new LocalEngineHost());
      await startDevFormDeckGame(hero, "hero", store);
      expect(store.state.game?.players[0]?.identity.form).toBe("hero");
      expect(store.state.legal?.actions.kind).toBe("turn");
    },
    60_000,
  );
});
