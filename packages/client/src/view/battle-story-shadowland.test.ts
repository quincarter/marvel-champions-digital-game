import { describe, expect, test } from "vitest";
import type { Adjustment, GameState, LogValue } from "@mc/engine";
import { seedShadowlandComposed, type ShadowlandRunStop } from "../campaign/dev-fixtures.js";
import { battlesOf, clear, defeat, fill, find, first, heroForm, play, withLog } from "./battle-story-testing.js";

const { battle, opening, lines } = battlesOf<ShadowlandRunStop>("shadowland", seedShadowlandComposed);
const flag = (value: boolean): LogValue => ({ kind: "flag", value });
const adjust = (game: GameState, adjustment: Adjustment) =>
  play(game, { type: "adjust", playerId: first(game).playerId, adjustment });
/** Five corruption counters put on a Creeping Corruption by hand: the card turns itself over. */
const corrupted = (game: GameState) =>
  adjust(game, {
    kind: "counters",
    instanceId: Object.values(game.instances).find(
      (card) => (card.cardId as string) === "65072a" && card.controllerId === game.firstPlayerId,
    )!.instanceId,
    counterType: "corruption",
    amount: 5,
  });
const hit = (game: GameState, amount: number) =>
  adjust(game, { kind: "damage", instanceId: game.activeVillainId, amount });

describe("Shadowland's battle lines", () => {
  test("Shadows in the Night: two positions, a villain with two sides, and the corruption", async () => {
    const node = "shadows-in-the-night";
    const game = await battle("fresh");
    expect(opening(game, node)).toEqual(["night-opening", "night-opening-corruption"]);
    expect(lines(node, corrupted(game))).toEqual(["night-overpowering"]);
    expect(lines(node, hit(game, 60))).toContain("night-second-side");
    expect(lines(node, fill(game, game.mainScheme.instanceId))).toContain("night-lockdown");
    const climb = play(game, {
      type: "useAbility",
      playerId: first(game).playerId,
      cardInstanceId: find(game, "65004a").instanceId,
      abilityId: "65004a.the-streets-below-constant" as never,
      payment: [],
    });
    expect(lines(node, climb)).toContain("night-street");
    expect(lines(node, { state: game, events: defeat("schemeDefeated", "65007") })).toEqual(["night-entrances"]);
  }, 60_000);

  test("Shadow Labyrinth: what the last mission left on the heroes, the maze, and who is at the end of it", async () => {
    const node = "shadow-labyrinth";
    const game = await battle("afterIssue1");
    expect(opening(withLog(game, {}, { overpowering1: flag(true) }), node)).toEqual([
      "maze-opening",
      "maze-opening-marked",
    ]);
    expect(opening(withLog(game, {}, { overpowering1: flag(false) }), node)).toEqual([
      "maze-opening",
      "maze-opening-clear",
    ]);
    const turn = play(game, { type: "endTurn", playerId: first(game).playerId });
    const second = game.players.find((seat) => seat.playerId !== game.firstPlayerId)!;
    const round = play(turn.state, { type: "endTurn", playerId: second.playerId });
    expect(lines(node, round)).toContain("maze-passage");
    expect(lines(node, { state: game, events: defeat("schemeDefeated", "65043") })).toEqual(["maze-hidden-door"]);
    expect(lines(node, clear(heroForm(game), "65038a"))).toContain("maze-last-room");
    expect(lines(node, corrupted(game))).toEqual(["maze-overpowering"]);
  }, 60_000);

  test("Heart of Shadow: the flower, the last protégés and the Beast", async () => {
    const node = "heart-of-shadow";
    const game = await battle("afterIssue2");
    const at = (overpowering2: boolean) => opening(withLog(game, {}, { overpowering2: flag(overpowering2) }), node);
    expect(at(true)).toEqual(["heart-opening", "heart-opening-marked", "heart-opening-proteges"]);
    expect(at(false)).toEqual(["heart-opening", "heart-opening-clear", "heart-opening-proteges"]);
    expect(lines(node, hit(game, 40))).toContain("heart-beast");
    for (const id of ["65020", "65021", "65022", "65023"])
      expect(lines(node, { state: game, events: defeat("characterDefeated", id) }), id).toEqual(["heart-protege"]);
    expect(lines(node, corrupted(game))).toEqual(["heart-overpowering"]);
  }, 60_000);
});
