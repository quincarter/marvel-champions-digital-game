/**
 * Whether a scenario's own villain picture is of the villain on the table. It is only when the scenario has one villain,
 * that villain is fixed, and it is the active one: a scenario that draws or chooses its villain, or has several, is
 * pictured as a group, and a villain brought in later is another card.
 */
import type { Scenario } from "@mc/content";

export interface VillainOnTable {
  readonly scenario: Scenario | undefined;
  /** The active villain's card. */
  readonly cardId: string;
  /** How many villains the game has. */
  readonly villains: number;
  /** A team game, where this board's villain need not be the configured scenario's. */
  readonly teams: boolean;
}

/** The id of the scenario whose picture to show, or null to show the villain's own card. */
export function villainPictureScenario({ scenario, cardId, villains, teams }: VillainOnTable): string | null {
  if (!scenario || teams || villains !== 1 || scenario.multipleVillains) return null;
  if (scenario.startingVillain !== undefined || scenario.randomVillainName !== undefined) return null;
  const choice = scenario.villainOptions;
  if (choice && choice.chosenVillain !== "setAside") return null;
  const own = [scenario.villainCardId, scenario.expertVillains?.villainCardId];
  return own.some((id) => id === cardId) ? (scenario.id as string) : null;
}
