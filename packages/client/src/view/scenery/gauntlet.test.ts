import type { GameState, InstanceId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { seedMtsComposed, type MtsRunStop } from "../../campaign/dev-fixtures.js";
import { loadCardText } from "../card-text.js";
import { loadCardNames } from "../card-names.js";
import { battlesOf, endRound, find, heroForm, patch } from "../battle-story-testing.js";
import { GAUNTLET_CARD, gauntletView, hasGauntletSet, litStones, STONES, stoneNames } from "./gauntlet.js";

const { battle } = battlesOf<MtsRunStop>("mts", seedMtsComposed);

/** The Stones standing as environments, read off the table itself rather than through the model. */
const stonesOnTable = (game: GameState): string[] =>
  game.villainArea
    .map((id) => game.instances[id]!.cardId as string)
    .filter((code) => STONES.some((stone) => stone.cardId === code))
    .sort();

const putStones = (game: GameState, codes: readonly string[]): GameState => {
  const ids: InstanceId[] = codes.map((code) => find(game, code).instanceId);
  const faceUp = ids.reduce((state, id) => patch(state, id, { faceup: true }), game);
  return { ...faceUp, villainArea: [...new Set([...faceUp.villainArea, ...ids])] };
};

describe("the Gauntlet's lights", () => {
  it("lights the one Stone Thanos's setup put into play, and follows his activation", async () => {
    const before = heroForm(await battle("afterIssue2"));
    const opening = litStones(gauntletView(before));
    expect(opening).toHaveLength(1);
    expect(opening).toEqual(stonesOnTable(before));
    // He activates against each player: the Stone resolves and is discarded, so its socket goes dark.
    const after = endRound(before).state;
    expect(litStones(gauntletView(after))).toEqual(stonesOnTable(after));
    expect(litStones(gauntletView(after))).not.toContain(opening[0]);
  }, 120_000);

  it("is there for Loki too, and gone when the Gauntlet is not in play", async () => {
    const loki = await battle("beforeFinale");
    expect(gauntletView(loki)?.sockets.map((socket) => socket.cardId)).toEqual(STONES.map((stone) => stone.cardId));
    const gauntlet = find(loki, GAUNTLET_CARD);
    const host = gauntlet.attachedTo!;
    const without = patch(loki, host, {
      attachments: loki.instances[host]!.attachments.filter((id) => id !== gauntlet.instanceId),
    });
    expect(gauntletView(without)).toBeNull();
  }, 120_000);

  it("glows only with all six, and never lights a Stone that is facedown", async () => {
    const game = await battle("afterIssue2");
    const codes = STONES.map((stone) => stone.cardId);
    const bare: GameState = {
      ...game,
      villainArea: game.villainArea.filter((id) => !codes.includes(game.instances[id]!.cardId as string)),
    };
    expect(gauntletView(putStones(bare, codes.slice(1)))?.all).toBe(false);
    const all = putStones(bare, codes);
    expect(gauntletView(all)?.all).toBe(true);
    const hidden = patch(all, find(all, "21130").instanceId, { faceup: false });
    expect(litStones(gauntletView(hidden))).toEqual(codes.slice(1));
    expect(gauntletView(hidden)?.all).toBe(false);
  }, 120_000);

  it("goes to the box's Gauntlet scenarios and any game that took the set", () => {
    expect(hasGauntletSet("thanos", undefined)).toBe(true);
    expect(hasGauntletSet("loki", [])).toBe(true);
    expect(hasGauntletSet("rhino", ["infinity_gauntlet"])).toBe(true);
    expect(hasGauntletSet("hela", ["frost_giants"])).toBe(false);
  });
});

describe("the Stones' names", () => {
  it("are the printed ones in each card language", async () => {
    const game = await battle("fresh");
    await Promise.all([loadCardText("es"), loadCardNames("es")]);
    const names = (lang: "en" | "es") => STONES.map((stone) => stoneNames(game, lang).get(stone.cardId));
    expect(names("es")).toEqual([
      "Gema de la Mente",
      "Gema del Poder",
      "Gema de la Realidad",
      "Gema del Alma",
      "Gema del Espacio",
      "Gema del Tiempo",
    ]);
    expect(names("en")).toEqual([
      "Mind Stone",
      "Power Stone",
      "Reality Stone",
      "Soul Stone",
      "Space Stone",
      "Time Stone",
    ]);
  }, 60_000);

  it("leaves a Stone dark while it is still in the air", async () => {
    const codes = STONES.map((stone) => stone.cardId);
    const all = putStones(await battle("afterIssue2"), codes);
    const flying = find(all, codes[0]!).instanceId;
    expect(litStones(gauntletView(all, new Set([flying])))).toEqual(codes.slice(1));
    expect(litStones(gauntletView(all))).toEqual(codes);
  }, 120_000);
});
