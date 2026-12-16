import { maxHitPoints, type GameEvent, type GameState } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { DevStateHost } from "../engine/dev-state-host.js";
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
    // A card revealed where it already was in play (found in play, RRG 1.8 "Find" p. 19) never came off the deck.
    expect(spotsOf(on, [{ ...reveal, inPlay: true } as GameEvent])).toEqual([]);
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

  // Review of PR 1532: a villain's next stage is revealed (RRG 1.8 "Villain Defeat") as a card in play showing its new
  // face, which never came off the encounter deck. Rhino I one damage from defeat, and the hero attacks.
  test("a villain stage defeated on the player's turn gets no spotlight: the next stage was never drawn", async () => {
    const config = {
      scenarioId: "rhino",
      difficulty: "standard",
      players: [{ starterDeckId: "core-spider-man-justice" }],
      seed: 11,
    } as const;
    const first = new SessionStore(new LocalEngineHost());
    await first.start(config);
    for (let guard = 0; guard < 10 && first.state.legal?.actions.kind === "choice"; guard++) {
      const choice = first.state.legal.actions.choice;
      await first.resolveChoice(choice.options.slice(0, choice.minSelections).map((o) => o.optionId));
    }
    const flip = first.state.legal?.actions.kind === "turn" ? first.state.legal.actions.legal : [];
    const change = flip.find((entry) => entry.action.kind === "changeForm");
    if (change && first.state.game!.players[0]!.identity.form === "alterEgo") await first.dispatch(change.example);
    const ready = first.state.game!;
    const villain = ready.villains[0]!.instanceId;
    const hp = maxHitPoints(ready, villain, POOL_DEPS)!;
    const staged = {
      ...ready,
      instances: { ...ready.instances, [villain]: { ...ready.instances[villain]!, damage: hp - 1 } },
    } as GameState;
    const store = new SessionStore(new DevStateHost(staged, POOL_DEPS));
    await store.start(config);
    const turn = store.state.legal!.actions;
    if (turn.kind !== "turn") throw new Error("not the player's turn");
    const attack = turn.legal.find((entry) => entry.action.kind === "basicAttack");
    if (!attack) throw new Error("no basic attack");
    await store.dispatch(attack.example);
    const events = [...store.state.lastEvents];
    for (let guard = 0; guard < 10 && store.state.legal?.actions.kind === "choice"; guard++) {
      const choice = store.state.legal.actions.choice;
      await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o) => o.optionId));
      events.push(...store.state.lastEvents);
    }
    const reveals = events.flatMap((event) => (event.type === "encounterCardRevealed" ? [event] : []));
    const stage = reveals.find((event) => event.instanceId === villain);
    expect(stage?.inPlay, "the next stage is revealed as a new face").toBe(true);
    const after = store.state.game!;
    const spots = turnSpotlightsOfCommand(on, events, after, staged, after.players[0]!.playerId, 1);
    // Only what was really revealed gets one: Rhino II's side scheme does (it is put into play by a reveal), the stage
    // does not.
    expect(spots.map((spot) => spot.card)).not.toContain(villain);
    expect(spots).toHaveLength(reveals.length - 1);
  }, 60_000);
});
