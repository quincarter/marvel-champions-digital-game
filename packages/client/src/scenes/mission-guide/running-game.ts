/** What the Mission guide (issue #1678) opens on over a running game: Pause and the setup screen both ask here. */
import { gameScenarios } from "../../content/game-deps.js";
import { appSession } from "../../session.js";
import { missionStageIdsOf, type MissionGuideData } from "./page-model.js";

/** The running game's scenario and campaign; null without a scenario. */
export function missionGuideNow(): MissionGuideData | null {
  const { config, game } = appSession().store.state;
  if (!config?.scenarioId) return null;
  const scenario = gameScenarios().find((candidate) => (candidate.id as string) === config.scenarioId) ?? null;
  const mainSchemeStageIds = missionStageIdsOf(config, game, scenario);
  return {
    scenarioId: config.scenarioId,
    campaignId: config.campaign?.campaignId ?? null,
    ...(mainSchemeStageIds ? { mainSchemeStageIds } : {}),
  };
}
