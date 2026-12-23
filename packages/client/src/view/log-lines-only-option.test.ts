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
import { unavailableOptionLines } from "./ability-refusal.js";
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

describe("the form's player is named only when that player is the one choosing (#1401 review)", () => {
  const ABILITY = "test.form-read-for-another-player" as AbilityId;
  /** "The first player chooses: … • [only if that player is a hero] Deal 3 damage to their hero", inside a per-player loop. */
  const deps = {
    ...CORE_DEPS,
    abilities: {
      ...CORE_DEPS.abilities,
      [ABILITY]: {
        kind: "action",
        effects: [
          {
            kind: "chooseOne",
            chooser: { kind: "firstPlayer" },
            options: [
              { label: "Place 2 threat here", effects: [] },
              {
                label: "Deal 3 damage to their hero",
                condition: { kind: "form", player: { kind: "scoped" }, form: "hero" },
                effects: [],
              },
            ],
          },
        ],
      },
    },
  } as unknown as typeof CORE_DEPS;

  test("'you' on both sides gets the generic words: a controller-less encounter choice falls to the first player", () => {
    const YOU_ABILITY = "test.form-read-for-you" as AbilityId;
    const youDeps = {
      ...deps,
      abilities: {
        ...deps.abilities,
        [YOU_ABILITY]: {
          kind: "action",
          effects: [
            {
              kind: "chooseOne",
              chooser: { kind: "controller" },
              options: [
                { label: "Place 2 threat here", effects: [] },
                {
                  label: "Deal 3 damage to your hero",
                  condition: { kind: "form", player: { kind: "controller" }, form: "hero" },
                  effects: [],
                },
              ],
            },
          ],
        },
      },
    } as unknown as typeof CORE_DEPS;
    const unavailable = {
      chooserId: first,
      sourceInstanceId: null,
      abilityId: YOU_ABILITY,
      options: [{ index: 1, label: "Deal 3 damage to your hero", reason: "condition" as const }],
    };
    expect(unavailableOptionLines(game, unavailable, youDeps)).toEqual([
      "Deal 3 damage to your hero: its condition is not met",
    ]);
  });

  test("a chooser deciding about another player's form gets the generic words, not their own name", () => {
    const unavailable = {
      chooserId: first,
      sourceInstanceId: null,
      abilityId: ABILITY,
      options: [{ index: 1, label: "Deal 3 damage to their hero", reason: "condition" as const }],
    };
    expect(unavailableOptionLines(game, unavailable, deps)).toEqual([
      "Deal 3 damage to their hero: its condition is not met",
    ]);
  });
});

describe("no option left at all (#1655)", () => {
  const none = (chooserId: PlayerId): GameEvent => ({
    type: "noOptionAvailable",
    unavailable: {
      chooserId,
      sourceInstanceId: null,
      abilityId: null,
      options: [
        {
          index: 0,
          label: "Confuse the villain",
          reason: "noTarget",
          missing: { blocked: { instanceId: game.villains[0]!.instanceId, status: "confused", cause: "cannotHave" } },
        },
        { index: 1, label: "Stun a minion", reason: "noTarget", missing: { target: { categories: ["minion"] } } },
      ],
    },
  });
  const WHY = "Confuse the villain: Ultron cannot be confused. Stun a minion: there is no minion in play.";

  test("the log lists every option and why, and whose choice it was", () => {
    expect(logLine(none(first), game, first, CORE_DEPS)?.text).toBe(
      `No option left for you to choose. Not available: ${WHY}`,
    );
    expect(logLine(none(second), game, first, CORE_DEPS)?.text).toBe(
      `No option left for ${playerName(game, second)} to choose. Not available: ${WHY}`,
    );
  });
});
