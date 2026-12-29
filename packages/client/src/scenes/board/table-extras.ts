/**
 * What the Board and the setup table both hand the zone drawers besides the model, and how they share the villain's side
 * between the enemies and scenario areas, so the two draw the same table.
 */
import type { GameState, InstanceId } from "@mc/engine";
import { gameDeps } from "../../content/game-deps.js";
import { characterPanel, type BoardModel, type ScenarioPlayAreaPanel } from "../../view/board-model.js";
import { setAsideFooterHeight, setAsideLines, splitSetAside } from "../../view/encounter-pile-layout.js";
import type { BoardLayout } from "../../view/layout.js";
import { campaignCardsOf, looseMarks, type LooseMarks } from "../../view/loose-marks.js";
import { splitMissionArea, splitNeutralTab } from "../../view/mission-area-layout.js";
import type { ReferenceCardView } from "../../view/reference-cards.js";
import type { BoardDrawContext } from "./context.js";

type Extras = Pick<BoardDrawContext, "tableMarks" | "referenceCards" | "captivePanel" | "openEvidence" | "openAreaFan">;

/** Loose cards only: the marks, the printed rules cards and the strip's doors. A table with no door has none open. */
export function looseExtras(
  game: GameState,
  model: BoardModel,
  referenceCards: readonly ReferenceCardView[],
  doors: Pick<BoardDrawContext, "openEvidence" | "openAreaFan"> = {},
  /** Already read for the same game, where the layout asked first. */
  marks: LooseMarks | null = null,
): Extras {
  return {
    tableMarks: marks ?? looseMarks(game, gameDeps()),
    referenceCards,
    captivePanel: (id: InstanceId) => model.captives?.find((panel) => panel.instanceId === id),
    ...doors,
  };
}

export interface VillainSideSplit {
  readonly neutralTab: ReturnType<typeof splitNeutralTab> | null;
  readonly neutralAreas: readonly ScenarioPlayAreaPanel[];
  /** The scenario areas drawn at the foot of the enemies zone. */
  readonly stripAreas: readonly ScenarioPlayAreaPanel[];
  readonly mission: ReturnType<typeof splitMissionArea> | { readonly enemies: null; readonly area: null };
  readonly setAside: ReturnType<typeof splitSetAside> | null;
}

/**
 * A scenario area takes the foot of the enemies zone and set-aside cards the foot of the encounter column; the pod's
 * neutral area takes the foot of a phone's Threat tab. Loose cards keep all of them in their own strip under the
 * schemes (`loose/scenario-strip.ts`), so their zones stay whole.
 */
export function villainSideSplit(
  zones: BoardLayout["zones"],
  model: BoardModel,
  table: { readonly tabbed: boolean; readonly looseCards: boolean },
): VillainSideSplit {
  const neutralAreas = model.scenarioPlayAreas.filter((area) => area.neutral);
  const onTab = table.tabbed && neutralAreas.length > 0 && !table.looseCards;
  const stripAreas = table.looseCards
    ? []
    : onTab
      ? model.scenarioPlayAreas.filter((area) => !area.neutral)
      : model.scenarioPlayAreas;
  return {
    neutralTab: onTab && zones.threat ? splitNeutralTab(zones.threat) : null,
    neutralAreas,
    stripAreas,
    mission: zones.enemies
      ? splitMissionArea(zones.enemies, stripAreas.length > 0, { neutral: stripAreas.some((area) => area.neutral) })
      : { enemies: null, area: null },
    setAside:
      model.setAside && zones.encounter && !table.looseCards
        ? splitSetAside(
            zones.encounter,
            null,
            setAsideFooterHeight(setAsideLines(model.setAside.count, model.setAside.names, zones.encounter.width)),
          )
        : null,
  };
}

/**
 * Loose cards put the campaign's cards with the players whatever their type: one lying in the villain's area as an
 * environment goes to the first seat's play area while that seat is the one drawn. From another seat it stays where it
 * is, so it is never off the table.
 */
export function withCampaignCards(game: GameState, model: BoardModel): BoardModel {
  if (game.players[0]?.playerId !== model.perspectiveId) return model;
  const mine = campaignCardsOf(
    game,
    model.environments.map((panel) => panel.instanceId),
  );
  if (mine.length === 0) return model;
  return {
    ...model,
    environments: model.environments.filter((panel) => !mine.includes(panel.instanceId)),
    myPlayArea: [...model.myPlayArea, ...mine.map((id) => characterPanel(game, id, gameDeps()))],
  };
}
