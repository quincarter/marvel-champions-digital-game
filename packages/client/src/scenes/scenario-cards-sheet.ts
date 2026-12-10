/**
 * Opens "Every card" for a scenario (#1387): the set-cards sheet (`set-cards.ts`) with the villain's and main scheme's
 * stages and every card of the scenario's own sets, worked out by `view/scenario-cards.ts`. Choose a scenario and Table
 * setup open it over themselves.
 */
import type { Scenario } from "@mc/content";
import { currentCardsById, currentEncounterSets } from "../content/pool.js";
import { t } from "../i18n/translate.js";
import { scenarioCardSections, scenarioCardsTotal } from "../view/scenario-cards.js";
import { scenarioDetailOf } from "../view/scenario-detail.js";
import { SCENES } from "./keys.js";
import type { SetCardsData } from "./set-cards.js";

/** Launches an overlay over the screen (a `ScreenHost`'s `launch`, or Table setup's own `open`). */
export type LaunchOverlay = (key: string, data: object) => void;

export interface ScenarioCardsOptions {
  /** The screen under the sheet, whose input is held off while it is open. */
  readonly from: string;
  /** List the scenario's recommended modular sets too (Choose a scenario, where none is picked yet). */
  readonly recommended?: boolean;
}

/** Opens the sheet; a scenario with no cards to show (or none found) opens nothing. */
export function openScenarioCards(
  launch: LaunchOverlay,
  scenario: Scenario | undefined,
  options: ScenarioCardsOptions,
): void {
  if (!scenario) return;
  const cards = currentCardsById();
  const encounterSets = currentEncounterSets();
  const sections = scenarioCardSections(
    scenario,
    { cards, encounterSets },
    {
      stagesHeading: t("scenarioCards.stagesHeading"),
      stagesNote: t("scenarioCards.stagesNote"),
      ownNote: t("scenarioCards.ownNote"),
      optionNote: t("scenarioCards.optionNote"),
      poolNote: t("scenarioCards.poolNote"),
      expertNote: t("scenarioCards.expertNote"),
      schemeNote: t("scenarioCards.schemeNote"),
      schemeChoiceNote: t("scenarioCards.schemeChoiceNote"),
      recommendedNote: t("scenarioCards.recommendedNote"),
      villainWord: t("foe.villain"),
      mainSchemeWord: t("scenario.mainScheme"),
    },
    { recommended: options.recommended ?? false },
  );
  if (sections.length === 0) return;
  const villain = scenarioDetailOf(scenario, cards, encounterSets).displayName;
  launch(SCENES.setCards, {
    setId: sections[0]!.setId,
    title: t("scenarioCards.title", { villain }),
    subtitle: t("scenarioCards.subtitle", { count: scenarioCardsTotal(sections) }),
    sections,
    from: options.from,
  } satisfies SetCardsData);
}
