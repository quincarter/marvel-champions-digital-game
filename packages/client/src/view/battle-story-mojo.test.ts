import { describe, expect, test } from "vitest";
import type { Adjustment, GameEvent, GameState } from "@mc/engine";
import { seedMojoComposed, type MojoRunStop } from "../campaign/dev-fixtures.js";
import { battlesOf, clear, defeat, find, first, flag, heroForm, play, withLog } from "./battle-story-testing.js";

const { battle, opening, lines } = battlesOf<MojoRunStop>("mojo", seedMojoComposed);
const adjust = (game: GameState, adjustment: Adjustment) =>
  play(game, { type: "adjust", playerId: first(game).playerId, adjustment });
/** Ratings counters put on The Champion or The Challengers by hand, enough for the crowd to turn. */
const cheer = (game: GameState, id: string) =>
  adjust(game, {
    kind: "counters",
    instanceId: find(game, id).instanceId,
    counterType: "ratings",
    amount: 5 * game.players.length,
  });
const attachedToVillain = (game: GameState, id: string): GameEvent[] => [
  {
    type: "cardMoved",
    instanceId: find(game, id).instanceId,
    cardId: id,
    to: { kind: "attachment", hostInstanceId: game.activeVillainId },
  } as unknown as GameEvent,
];

describe("MojoMania's battle lines", () => {
  test("MaGog: the crowd turns, one way or the other", async () => {
    const game = await battle("fresh");
    expect(opening(game, "magog")).toEqual(["magog-opening", "magog-opening-longshot"]);
    expect(lines("magog", cheer(game, "39004a"))).toEqual(["magog-challengers"]);
    expect(lines("magog", cheer(game, "39003a"))).toEqual(["magog-champion"]);
    expect(lines("magog", { state: game, events: defeat("characterDefeated", "39007") })).toEqual(["magog-contender"]);
    expect(lines("magog", { state: game, events: defeat("schemeDefeated", "39008") })).toEqual(["magog-crowd"]);
  }, 60_000);

  test("Spiral: who is on set, and she is cornered when the show deck says so, or gets away again", async () => {
    const game = await battle("afterIssue1");
    const at = (value: boolean) => opening(withLog(game, { longshotInPlay: flag(value) }), "spiral");
    expect(at(true)).toEqual(["spiral-opening", "spiral-opening-longshot"]);
    expect(at(false)).toEqual(["spiral-opening", "spiral-opening-no-longshot"]);
    // Cornered! on top of the show deck, then the search cleared by a real thwart.
    const cornered = find(game, "39017").instanceId;
    const show = game.scenarioDecks["show"]!;
    const stacked: GameState = {
      ...game,
      scenarioDecks: {
        ...game.scenarioDecks,
        show: { ...show, deck: [cornered, ...show.deck.filter((id) => id !== cornered)] },
      },
    };
    expect(lines("spiral", clear(heroForm(stacked), "39016"))).toContain("spiral-cornered");
    const gone = [{ type: "villainFlipped", instanceId: game.activeVillainId, from: "B", to: "A" }];
    expect(lines("spiral", { state: game, events: gone as unknown as GameEvent[] })).toEqual(["spiral-escaped"]);
    expect(lines("spiral", { state: game, events: attachedToVillain(game, "39018") })).toEqual(["spiral-swords"]);
  }, 60_000);

  test("Mojo: the cameras, the wheel and the staff", async () => {
    const game = await battle("afterIssue2");
    const at = (value: boolean) => opening(withLog(game, { longshotInPlay: flag(value) }), "mojo");
    expect(at(true)).toEqual(["mojo-opening", "mojo-opening-longshot"]);
    expect(at(false)).toEqual(["mojo-opening", "mojo-opening-no-longshot"]);
    const hero = heroForm(game);
    expect(lines("mojo", play(hero, { type: "endTurn", playerId: first(hero).playerId }))).toContain("mojo-cameras");
    const wheel = [{ type: "cardFlipped", instanceId: find(game, "39026a").instanceId, flipped: true } as GameEvent];
    expect(lines("mojo", { state: game, events: wheel })).toEqual(["mojo-wheel"]);
    expect(lines("mojo", { state: game, events: attachedToVillain(game, "39027") })).toEqual(["mojo-domo"]);
    expect(lines("mojo", { state: game, events: defeat("schemeDefeated", "39031") })).toEqual(["mojo-undercover"]);
  }, 60_000);
});
