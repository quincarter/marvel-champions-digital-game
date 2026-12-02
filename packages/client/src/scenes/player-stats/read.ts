/** Reads the saves and folds them into Your stats under `filter` (the fold runs in the stats worker). */
import { appSession } from "../../session.js";
import { loadPlayerStats } from "../../view/player-stats-client.js";
import type { PlayerStats, StatsFilter } from "../../view/player-stats-model.js";

export async function readPlayerStats(filter: StatsFilter): Promise<PlayerStats> {
  return loadPlayerStats(await appSession().store.listSaves(), undefined, filter);
}
