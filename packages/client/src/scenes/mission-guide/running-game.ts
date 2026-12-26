/** What the Mission guide (issue #1678) opens on over a running game: Pause and the setup screen both ask here. */
import type { Scenario } from "@mc/content";
import { packScenarioRecords } from "@mc/mod-sdk/game";
import { gameScenarios } from "../../content/game-deps.js";
import { appSession } from "../../session.js";
import { balancedTogglesIn } from "../../view/mission-guide.js";
import { toldBattleOf, type ToldBattle } from "../../view/mission-told-model.js";
import { missionStageIdsOf, type MissionGuideData } from "./page-model.js";

/** The running game's scenario, a pack's own first; null when it is not one the game knows. */
export function runningScenario(): Scenario | null {
  const { config } = appSession().store.state;
  if (!config?.scenarioId) return null;
  return (
    [...packScenarioRecords(config.packs ?? []), ...gameScenarios()].find(
      (candidate) => (candidate.id as string) === config.scenarioId,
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
    scenarioId: config.scenarioId,
    campaignId: config.campaign?.campaignId ?? null,
    players: config.players.length,
    overBattle: true,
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
