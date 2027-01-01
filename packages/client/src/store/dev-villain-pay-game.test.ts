import { expect, test } from "vitest";
import { gameDeps } from "../content/game-deps.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { tableCanAsk } from "../view/ask-surface.js";
import { shufflesShownOf } from "../view/deck-shuffles.js";
import { foundQuestionOf } from "../view/found-cards.js";
import { startVillainPayGame, startVillainSearchGame } from "./dev-villain-pay-game.js";
import { SessionStore } from "./session-store.js";

test("a card played in the villain phase is paid for on the table, and a payment it cannot show is not", async () => {
  const store = new SessionStore(new LocalEngineHost());
  await (
    await startVillainPayGame(store)
  )();
  const game = store.state.game!;
  const choice = game.pendingChoice!;
  expect([game.step.phase, choice.prompt.kind]).toEqual(["villain", "payForCard"]);
  expect(tableCanAsk(game, choice, gameDeps())).toBe(true);
  // "Spend 2 different resources" has a rule the count of a bar cannot show.
  const ruled = { ...choice, prompt: { kind: "spendResources", distinctTypes: 2 } } as unknown as typeof choice;
  expect(tableCanAsk(game, ruled, gameDeps())).toBe(false);
}, 120_000);

test("a search of the encounter deck in the villain phase ends in its shuffle", async () => {
  const store = new SessionStore(new LocalEngineHost());
  await (
    await startVillainSearchGame(store)
  )();
  const game = store.state.game!;
  const choice = game.pendingChoice!;
  expect([game.step.phase, choice.prompt.kind]).toEqual(["villain", "chooseCards"]);
  const { cards } = foundQuestionOf(game, choice, [], gameDeps())!;
  expect(cards.some(({ pile }) => pile.kind === "encounterDeck")).toBe(true);
  await store.resolveChoice([choice.options[0]!.optionId]);
  const { lastEvents, perspectiveId } = store.state;
  expect(shufflesShownOf(lastEvents, null, store.state.game!, perspectiveId, cards)).toHaveLength(1);
}, 120_000);
