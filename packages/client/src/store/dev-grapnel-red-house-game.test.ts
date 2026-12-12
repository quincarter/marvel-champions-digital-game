import { afterEach, describe, expect, test } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { thwartStatCaptionsOf } from "../view/thwart-stat-choice.js";
import { codeOf } from "./dev-game-steps.js";
import { startGrapnelRedHouseGame } from "./dev-grapnel-red-house-game.js";
import { SessionStore } from "./session-store.js";

const RED_HOUSE = "04139";

afterEach(useEnglish);

async function atTheSchemes() {
  const store = new SessionStore(new LocalEngineHost());
  await startGrapnelRedHouseGame(store);
  expect(store.state.error).toBeNull();
  const game = store.state.game!;
  const choice = game.pendingChoice!;
  expect(choice.prompt.kind).toBe("chooseBasicPowerTarget");
  const tiles = choice.options.map((option) => ({
    optionId: option.optionId,
    cardId: option.ref.kind === "card" ? codeOf(game, option.ref.instanceId) : "",
    instanceId: option.ref.kind === "card" ? option.ref.instanceId : ("" as never),
  }));
  return { store, game, choice, tiles, captions: thwartStatCaptionsOf(game, choice, POOL_DEPS) };
}

/** Reported by GarethMagis: Grapnel Launcher showed The Red House twice, with nothing to say which tile was which. */
describe("Grapnel Launcher with The Red House in play", () => {
  test("The Red House's two tiles say THW and ATK, and the main scheme says its THW too", async () => {
    const { tiles, captions } = await atTheSchemes();
    const words = (cardId: string) =>
      tiles.filter((tile) => tile.cardId === cardId).map((tile) => captions.get(tile.optionId));
    // Cable has THW 2 and ATK 2; Grapnel Launcher's +1 is THW only.
    expect(words(RED_HOUSE)).toEqual(["With THW 3", "With ATK 2"]);
    const others = tiles.filter((tile) => tile.cardId !== RED_HOUSE);
    expect(others.length).toBeGreaterThan(0);
    for (const tile of others) expect(captions.get(tile.optionId)).toBe("With THW 3");
  }, 60_000);

  test.each([0, 1])(
    "tile %i removes the threat its words say",
    async (index) => {
      const { store, game, tiles, captions } = await atTheSchemes();
      const tile = tiles.filter((each) => each.cardId === RED_HOUSE)[index]!;
      const before = game.instances[tile.instanceId]!.threat;
      await store.resolveChoice([tile.optionId]);
      const after = store.state.game!.instances[tile.instanceId]!.threat;
      expect(before - after).toBe(Number(/\d+$/.exec(captions.get(tile.optionId)!)![0]));
    },
    60_000,
  );

  test("in Spanish the stats are INT and ATQ", async () => {
    useSpanish();
    const { tiles, captions } = await atTheSchemes();
    const twins = tiles.filter((tile) => tile.cardId === RED_HOUSE).map((tile) => captions.get(tile.optionId));
    expect(twins).toEqual(["Con INT 3", "Con ATQ 2"]);
  }, 60_000);
});
