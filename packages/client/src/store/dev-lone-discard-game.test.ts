import type { GameState, PendingChoice } from "@mc/engine";
import { describe, expect, test } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { inLanguage } from "../i18n/translate.js";
import { loadCardNames, localizedNameOf, resetCardNamesForTest } from "../view/card-names.js";
import { confirmMinimum } from "../view/choice-focus.js";
import { promptTitleOf } from "../view/choice-source.js";
import { loneDiscardOf } from "../view/held-pick.js";
import { openingSelectionOf } from "../view/opening-selection.js";
import { decisionAskOf } from "../view/villain-decision-notice.js";
import {
  LONE_DISCARDS,
  loneDiscardHost,
  loneDiscardState,
  offeredCodesOf,
  startLoneDiscardGame,
  withHand,
} from "./dev-lone-discard-game.js";
import { SessionStore } from "./session-store.js";

describe("a card effect that may discard one card", () => {
  test.each(LONE_DISCARDS)(
    "%s: is asked by its name, and nothing is picked for a stray Enter or Start to throw away",
    async (pick) => {
      const store = new SessionStore(await loneDiscardHost(pick));
      await (
        await startLoneDiscardGame(store, pick)
      )();
      const game = store.state.game!;
      const choice = game.pendingChoice!;
      const name = pick === "scout" ? "Bamf!" : "Backflip";
      expect(offeredCodesOf(game)).toEqual([pick === "scout" ? "48006" : "01003"]);
      expect(loneDiscardOf(game, choice)?.title).toBe(`Discard ${name}?`);
      // An unfocused Enter or Start commits only what is picked.
      expect(openingSelectionOf(game, choice, POOL_DEPS)).toEqual([]);
      expect(confirmMinimum(choice)).toBe(1);
      // The villain phase's notice and every other place that words the question say the same.
      expect(promptTitleOf(choice.prompt, POOL_DEPS, choice, game)).toBe(`Discard ${name}?`);
      expect(decisionAskOf(game, choice, choice.playerId, POOL_DEPS).question).toContain(`iscard ${name}?`);
    },
    120_000,
  );

  test("a card that shares its title with one in play keeps its qualifier beside its Spanish title", async () => {
    const base = withHand(await loneDiscardState("villain"), ["31022"]);
    const [seat, ...others] = base.players;
    const game: GameState = {
      ...base,
      players: [{ ...seat!, identity: { ...seat!.identity, form: "hero" } }, ...others],
    };
    const [instanceId] = seat!.hand;
    const choice = {
      playerId: seat!.playerId,
      prompt: { kind: "discardDownToHandSize", handSize: 5 },
      options: [{ optionId: instanceId, label: "Spider-Man", ref: { kind: "card", instanceId } }],
      minSelections: 0,
      maxSelections: 1,
    } as unknown as PendingChoice;
    expect(loneDiscardOf(game, choice)?.title).toBe("Discard Spider-Man (Otto Octavius)?");
    await loadCardNames("es");
    const spanish = localizedNameOf("31022", "es");
    expect(spanish).not.toBeNull();
    expect(inLanguage("es", () => loneDiscardOf(game, choice)?.title)).toBe(`¿Descartar ${spanish} (Otto Octavius)?`);
    resetCardNamesForTest();
  }, 120_000);
});
