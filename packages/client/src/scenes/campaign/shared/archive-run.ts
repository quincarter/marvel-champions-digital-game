/**
 * Archives a run the way `CampaignService.abandon` defines it: the status is written first (so a run is never active with its game
 * retired), and the games are retired best effort. When some game was not retired, the run is already abandoned and the retire is
 * retried once through `retireAbandonedGames`, which is idempotent; a retry that still fails leaves a stray game on an abandoned run,
 * never an active run, so it is not a failure of the archive. Only the status write failing throws.
 */
import type { CampaignRecord } from "../../../engine/campaign-storage.js";

/** The parts of the campaign service this needs (so it is tested without the whole service). */
export interface ArchivingService {
  abandon(id: string): Promise<{ readonly gamesRetired: boolean }>;
  load(id: string): Promise<CampaignRecord | null>;
  retireAbandonedGames(record: CampaignRecord): Promise<boolean>;
}

export async function archiveRunOf(service: ArchivingService, id: string): Promise<void> {
  const { gamesRetired } = await service.abandon(id);
  if (gamesRetired) return;
  try {
    const record = await service.load(id);
    if (record) await service.retireAbandonedGames(record);
  } catch {
    // The run is abandoned: a stray game is retired the next time the run is opened or retried; the archive stands.
  }
}
