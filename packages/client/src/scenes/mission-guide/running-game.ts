/** What the Mission guide (issue #1678) opens on over a running game: Pause and the setup screen both ask here. */
import type { Scenario } from "@mc/content";
import { activeTeamOf, teamOf, type GameState, type PlayerId } from "@mc/engine";
import { packScenarioRecords } from "@mc/mod-sdk/game";
import { gameScenarios } from "../../content/game-deps.js";
import type { SessionConfig } from "../../engine/host.js";
import { appSession } from "../../session.js";
import { balancedTogglesIn } from "../../view/mission-guide.js";
import { toldBattleOf, type ToldBattle } from "../../view/mission-told-model.js";
import { devicePlayers } from "../device-players.js";
import { missionStageIdsOf, type MissionGuideData } from "./page-model.js";

/**
 * The scenario this device plays against. A Competitive game's config names the registration team's, but the teams trade
 * scenarios (MC56 p. 14): each faces the other's leader. One device with both teams has the team that is active.
 */
function facedScenarioId(config: SessionConfig, game: GameState | null): string {
  if (!config.competitive || !game) return config.scenarioId;
  const seat = devicePlayers()[0] ?? (config.localSeats?.[0] as PlayerId | undefined);
  const team = seat ? teamOf(game, seat) : activeTeamOf(game);
  const [registration, resistance] = config.competitive.teams;
  return (team?.side === "resistance" ? registration : resistance).leaderScenarioId;
}

/** The running game's scenario, a pack's own first; null when it is not one the game knows. */
export function runningScenario(): Scenario | null {
  const { config, game } = appSession().store.state;
  if (!config?.scenarioId) return null;
  const scenarioId = facedScenarioId(config, game);
  return (
    [...packScenarioRecords(config.packs ?? []), ...gameScenarios()].find(
      (candidate) => (candidate.id as string) === scenarioId,
    ) ?? null
  );
}

/** The running game's scenario and campaign; null without a scenario. */
export function missionGuideNow(): MissionGuideData | null {
  const { config, game } = appSession().store.state;
  if (!config?.scenarioId) return null;
  const scenario = runningScenario();
  // A default pick isn't in the config (`villainSessionFields`). A card-keyed choice has no set of its own to name.
  const options = scenario?.villainOptions;
  const villain =
    config.villainSetId ?? (options && options.keyedBy !== "card" ? (options.defaultSetId as string) : undefined);
  const mainSchemeStageIds = missionStageIdsOf(config, game, scenario);
  return {
    scenarioId: facedScenarioId(config, game),
    campaignId: config.campaign?.campaignId ?? null,
    players: config.players.length,
    overBattle: true,
    ...(config.competitive ? { way: "competitive" as const } : config.epic ? { way: "epic" as const } : {}),
    modes: config.campaign?.modes ?? config.modes ?? (config.difficulty === "expert" ? { expert: true } : {}),
    ...(config.campaign
      ? {
          nodeId: config.campaign.nodeId,
          log: config.campaign.log.shared,
          instructions: config.campaign.instructions.map((each) => each.instructionId),
          toggles: balancedTogglesIn(config.campaign.log, config.campaign.instructions),
        }
      : {}),
    ...(villain ? { villain } : {}),
    ...(config.packs ? { packs: config.packs } : {}),
    ...(mainSchemeStageIds ? { mainSchemeStageIds } : {}),
  };
}

/** What the running battle has told so far; read once, when the guide opens. */
export const toldBattleNow = (): ToldBattle | null => toldBattleOf(appSession().store.state);
