/** Whether a Civil War leader's scenario is unlocked now: what the builder offers, and the last build it may come back on. */
import { POOL_SCENARIOS } from "../content/pool.js";
import { unlocks } from "../progression/progression.js";

export function civilWarLeaderOpen(scenarioId: string): boolean {
  const scenario = POOL_SCENARIOS.find((one) => (one.id as string) === scenarioId);
  return scenario === undefined || unlocks().scenarioLock(scenario) === null;
}
