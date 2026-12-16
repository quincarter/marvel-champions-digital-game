/**
 * Which card spotlights one command on a player's turn plays over the table (`TurnBoostSpotlightOverlay`): the boost
 * cards it turned faceup (#1404) and the encounter cards it revealed (#1531), each under its own setting, in the order
 * they happened. Plain data, so the Board's launcher (`BoardScene#openTurnBoostSpotlight`) stays a thin caller and the
 * decision is tested on its own.
 */
import { cardOf, printsBoostAbility, type GameEvent, type GameState, type PlayerId } from "@mc/engine";
import { gameDeps } from "../content/game-deps.js";
import type { BoostSpotlightMode } from "../settings.js";
import { openActivationsOf } from "./boost-spotlight.js";
import { encounterTypeWordOf, turnCardSpotlightsOf, type CardSpotlight } from "./encounter-spotlight.js";
import { logLine } from "./log-lines.js";
import { cardName } from "./names.js";

export interface TurnSpotlightSettings {
  readonly boostSpotlight: BoostSpotlightMode;
  readonly encounterSpotlight: BoostSpotlightMode;
  readonly reducedMotion: boolean;
}

/**
 * The spotlights for a command that went from `previousGame` to `game` with `events`, or none: both settings off,
 * reduced motion, or a command that began in the villain phase (its walkthrough tells its own flips and reveals). A
 * command that ended the turn plays only what happened before it reached the villain phase. `version` makes each key
 * unique across commands.
 */
export function turnSpotlightsOfCommand(
  settings: TurnSpotlightSettings,
  events: readonly GameEvent[],
  game: GameState,
  previousGame: GameState,
  perspectiveId: PlayerId | null,
  version: number,
): readonly CardSpotlight[] {
  const boosts = settings.boostSpotlight !== "off";
  const reveals = settings.encounterSpotlight !== "off";
  if ((!boosts && !reveals) || settings.reducedMotion) return [];
  if (previousGame.step.phase === "villain") return [];
  const villainAt = events.findIndex((event) => event.type === "stepChanged" && event.to.phase === "villain");
  const before = villainAt < 0 ? events : events.slice(0, villainAt);
  return turnCardSpotlightsOf(
    before,
    {
      nameOf: (id) => cardName(game, id),
      printsBoost: (id) => printsBoostAbility(game, id),
      typeOf: (id) => encounterTypeWordOf(cardOf(game, id)?.type),
    },
    // Who revealed it, in the game log's own words.
    (event) => logLine(event, game, perspectiveId, gameDeps())?.text ?? null,
    (index) => `turn:${version}:${index}`,
    // An attack this command answered a question of (a defender, a Boost ability's choice) began before it.
    openActivationsOf(previousGame),
    { boosts, reveals },
  );
}
