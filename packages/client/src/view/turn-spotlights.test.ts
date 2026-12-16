import type { GameEvent, GameState } from "@mc/engine";
import { beforeAll, describe, expect, test } from "vitest";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import { turnSpotlightsOfCommand, type TurnSpotlightSettings } from "./turn-spotlights.js";

/**
 * Issue #1531: the spotlights a command on a player's turn plays over the table. A real Rhino game on the player's
 * first turn; the command's events are the engine's own shape for a card revealed off the encounter deck (Shadow of the
 * Past's reveal, `encounterCardRevealed`), so the line under the card is the game log's and the heading names its type.
 */
describe("the spotlights a command on a player's turn plays", () => {
  let game: GameState;
  let reveal: GameEvent;
  const on: TurnSpotlightSettings = { boostSpotlight: "click", encounterSpotlight: "click", reducedMotion: false };

  beforeAll(async () => {
    const store = new SessionStore(new LocalEngineHost());
    await store.start({
      scenarioId: "rhino",
      difficulty: "standard",
      players: [{ starterDeckId: "core-spider-man-justice" }],
      seed: 11,
    });
    game = store.state.game!;
    const deck = Object.values(game.encounterDecks)[0]!.deck;
    const card = deck[0]!;
    reveal = {
      type: "encounterCardRevealed",
      instanceId: card,
      cardId: game.instances[card]!.cardId,
      playerId: game.players[0]!.playerId,
    } as GameEvent;
  }, 60_000);

  const spotsOf = (settings: TurnSpotlightSettings, events: readonly GameEvent[], previous = game) =>
    turnSpotlightsOfCommand(settings, events, game, previous, game.players[0]!.playerId, 7);

  test("a card revealed on the player's turn comes off the deck, with the log's line and its type once turned", () => {
    const [spot] = spotsOf(on, [reveal]);
    expect(spot).toMatchObject({ kind: "encounter", from: "deck", faceUp: false, heading: "Encounter card" });
    if (spot?.kind !== "encounter") throw new Error("no encounter spotlight");
    expect(spot.line).toMatch(/revealed/);
    expect(spot.tag.startsWith("Encounter card")).toBe(true);
    expect(spot.key).toContain("turn:7:0");
  });

  test("none with its setting off, under reduced motion, or in a command that began in the villain phase", () => {
    expect(spotsOf({ ...on, encounterSpotlight: "off" }, [reveal])).toEqual([]);
    // The boost cards' setting is their own: with it off, a reveal still plays.
    expect(spotsOf({ ...on, boostSpotlight: "off" }, [reveal])).toHaveLength(1);
    expect(spotsOf({ ...on, reducedMotion: true }, [reveal])).toEqual([]);
    const inVillainPhase = { ...game, step: { ...game.step, phase: "villain" } } as GameState;
    expect(spotsOf(on, [reveal], inVillainPhase)).toEqual([]);
  });

  test("a command that ends the turn leaves what comes after the villain phase begins to the walkthrough", () => {
    const toVillain = { type: "stepChanged", to: { ...game.step, phase: "villain" } } as unknown as GameEvent;
    expect(spotsOf(on, [reveal, toVillain])).toHaveLength(1);
    expect(spotsOf(on, [toVillain, reveal])).toEqual([]);
  });
});
