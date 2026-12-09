/**
 * "Only option left" in a game of several players says whose choice it was and, for an option barred by the chooser's
 * form, why: Under Attack (01151), "Each player chooses to either place 2 threat here or deal 3 damage to their hero",
 * read in a two-player game as one player's pick forced on the next (#1401). An alter-ego player has no hero for the
 * damage (RRG 1.8 "Form, Change Form", p. 21; "Choose (Option)", p. 12), so only the threat is left for them.
 */
import type { AbilityId } from "@mc/content";
import { CORE_DEPS, coreScenario } from "@mc/cards";
import { createGame, type GameEvent, type GameState, type PlayerId } from "@mc/engine";
import { beforeAll, describe, expect, test } from "vitest";
import { logLine } from "./log-lines.js";
import { playerName } from "./names.js";

let game: GameState;
let first: PlayerId;
let second: PlayerId;

beforeAll(() => {
  const created = createGame(
    coreScenario("ultron", {
      players: [{ starterDeckId: "core-spider-man-justice" }, { starterDeckId: "core-she-hulk-aggression" }],
      seed: 11,
    }),
    CORE_DEPS,
  );
  if (!created.ok) throw new Error(created.error.message);
  game = created.state;
  [first, second] = game.players.map((p) => p.playerId) as [PlayerId, PlayerId];
});

const onlyThreatFor = (chooserId: PlayerId): GameEvent => ({
  type: "optionChosen",
  label: "Place 2 threat here",
  index: 0,
  onlyOption: true,
  unavailable: {
    chooserId,
    sourceInstanceId: null,
    abilityId: "01151.when-revealed" as AbilityId,
    options: [{ index: 1, label: "Deal 3 damage to your hero", reason: "condition" }],
  },
});

describe("Under Attack's only option, in a two-player game (#1401)", () => {
  test("names the player it was left for and that they are not in hero form", () => {
    const name = playerName(game, second);
    expect(logLine(onlyThreatFor(second), game, first, CORE_DEPS)?.text).toBe(
      `Only option left for ${name}: Place 2 threat here. Not available: Deal 3 damage to your hero: ${name} is not in hero form.`,
    );
  });

  test("says 'you' to the player it was left for", () => {
    const name = playerName(game, second);
    expect(logLine(onlyThreatFor(second), game, second, CORE_DEPS)?.text).toBe(
      `Only option left for you: Place 2 threat here. Not available: Deal 3 damage to your hero: ${name} is not in hero form.`,
    );
  });
});
