/** The cards a game's setup lays on the scenario's side, as the Briefing and the mission sheet picture them. */
const LAID_BY_SETUP = new Set(["main_scheme", "side_scheme", "player_side_scheme", "environment"]);

export function isSetupCardType(type: string | undefined): boolean {
  return type !== undefined && LAID_BY_SETUP.has(type);
}
