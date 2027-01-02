import { describe, expect, test } from "vitest";
import { gameDeps } from "../content/game-deps.js";
import { canDeclineChoice } from "../view/choice-focus.js";
import { asksOnTable, tableQuestionOf } from "../view/table-question.js";
import { drawnOutQuestionOf } from "../view/drawn-out-cards.js";
import { foundEnough, foundQuestionOf } from "../view/found-cards.js";
import { flyoutHost, startFlyout, type Flyout } from "./dev-flyout-game.js";
import { SessionStore } from "./session-store.js";

async function asked(which: Flyout) {
  const store = new SessionStore(await flyoutHost(which));
  await startFlyout(store, which);
  const game = store.state.game!;
  return { game, choice: game.pendingChoice! };
}

describe("the questions whose cards come out over the table, in real games", () => {
  test("Hydra Patrol's HYDRA minions come off the encounter deck", async () => {
    const { game, choice } = await asked("patrol");
    const found = foundQuestionOf(game, choice, [], gameDeps())!;
    expect(found.cards.length).toBeGreaterThan(1);
    expect(found.cards.every(({ pile }) => pile.kind === "encounterDeck" || pile.kind === "encounterDiscard")).toBe(
      true,
    );
  }, 120_000);

  test("Parental Guidance's events come from the hand and the discard pile", async () => {
    const { game, choice } = await asked("mixed");
    const piles = foundQuestionOf(game, choice, [], gameDeps())!.cards.map(({ pile }) => pile.kind);
    expect(new Set(piles)).toEqual(new Set(["hand", "discard"]));
  }, 120_000);

  test("with a discard added, Turn the Tide asks the hand in the same step as its damage", async () => {
    const store = new SessionStore(await flyoutHost("target-discard"));
    await startFlyout(store, "target-discard");
    const first = store.state.game!.pendingChoice!;
    await store.resolveChoice([first.options[0]!.optionId]);
    const { lastEvents, game } = store.state;
    expect(lastEvents.some((event) => event.type === "damageDealt")).toBe(true);
    const hand = game!.players[0]!.hand;
    const offered = game!.pendingChoice!.options.map(({ ref }) => ("instanceId" in ref ? ref.instanceId : null));
    expect(new Set(offered)).toEqual(new Set(hand));
  }, 120_000);

  test("a search that may take nothing can be sent with nothing picked", async () => {
    const { game, choice } = await asked("apartment");
    expect(foundQuestionOf(game, choice, [], gameDeps())!.cards.length).toBeGreaterThan(0);
    expect(canDeclineChoice(choice)).toBe(true);
    expect(foundEnough(choice, 1)).toBe(true);
  }, 120_000);

  test.each(["target", "target-many"] as const)(
    "Turn the Tide's enemies say under them whom they are engaged with and their health (%s)",
    async (which) => {
      const { game, choice } = await asked(which);
      expect(asksOnTable(game, choice)).toBe(true);
      const villain = game.villainArea[0]!;
      const source = { label: "", name: "", instanceId: villain };
      const table = tableQuestionOf(game, choice, [], source, gameDeps())!;
      const [second] = choice.options.slice(-1);
      const { cards, picked, optionIds } = drawnOutQuestionOf(game, table, [second!.optionId]);
      expect(cards).toHaveLength(choice.options.length);
      expect([...picked].map((id) => optionIds.get(id))).toEqual([second!.optionId]);
      const hulk = game.players[1]!;
      const theirs = cards.find(({ instanceId }) => hulk.playArea.includes(instanceId))!;
      expect(theirs.place?.near, "it comes from the player who has it").toBe(hulk.identity.instanceId);
      expect(theirs.place?.caption.length).toBeGreaterThan(1);
      expect(theirs.place?.caption.at(-1), "last, where a narrow card runs out of room").toMatch(/She-Hulk/);
      expect(cards.every(({ facedown }) => !facedown)).toBe(true);

      // A basic power's pick, and enemies put in order, come out by themselves and say as much.
      const basic = { ...choice, prompt: { ...choice.prompt, kind: "chooseBasicPowerTarget" } } as typeof choice;
      const order = { ...choice, prompt: { ...choice.prompt, kind: "orderEnemies" } } as typeof choice;
      const captionIn = (asks: typeof choice) =>
        foundQuestionOf(game, asks, [], gameDeps())!.cards.find(({ instanceId }) => instanceId === theirs.instanceId)!
          .place?.caption;
      expect(captionIn(basic)).toEqual([expect.stringMatching(/^\d+ HP$/), expect.stringMatching(/She-Hulk/)]);
      const power = {
        ...choice,
        prompt: { kind: "chooseBasicPower", powers: ["attack"], sourceInstanceId: null },
      } as typeof choice;
      expect(foundQuestionOf(game, power, [], gameDeps()), "choose who attacks").not.toBeNull();
      expect(captionIn(order)).toEqual([expect.stringMatching(/She-Hulk/)]);
    },
    120_000,
  );
});
