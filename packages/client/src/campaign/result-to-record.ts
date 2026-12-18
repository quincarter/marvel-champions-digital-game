/**
 * Issue #1568: keeps the host's "result to record" (`room-binding.ts`'s `resultToRecord`) in step with the bound run. Each record
 * the room is sent or adopts is read against the device's saves (`unfoldedResultOf`); only the newest read lands, and only while
 * the room is still bound to that run. Plain dependencies, so it is tested without a room or storage.
 */
import type { CampaignRecord } from "../engine/campaign-storage.js";
import type { SaveMeta } from "../engine/game-storage.js";
import type { ResultToRecord } from "./room-binding.js";
import { unfoldedResultOf } from "./unfolded-game.js";

export interface ResultToRecordDeps {
  readonly listSaves: () => Promise<readonly SaveMeta[]>;
  /** The run the room is bound to now, or null. */
  readonly boundRunId: () => string | null;
  readonly set: (next: ResultToRecord | null) => void;
}

export interface ResultToRecordReader {
  /** Reads `record` again; resolves once its answer has landed or been dropped. */
  readonly refresh: (record: CampaignRecord) => Promise<void>;
  /** Drops any read in flight and clears the result (the room plays no run any more). */
  readonly clear: () => void;
}

export function createResultToRecordReader(deps: ResultToRecordDeps): ResultToRecordReader {
  let reads = 0;
  return {
    async refresh(record) {
      const read = ++reads;
      let result: ReturnType<typeof unfoldedResultOf> = null;
      try {
        result = unfoldedResultOf(record, await deps.listSaves());
      } catch {
        // The saves could not be read: say nothing rather than something wrong; the Briefing still folds the game.
      }
      // A newer record was read meanwhile, or the room moved to another run (or none): this answer is about the past.
      if (read !== reads || deps.boundRunId() !== record.id) return;
      deps.set(result ? { runId: record.id, result } : null);
    },
    clear() {
      reads += 1;
      deps.set(null);
    },
  };
}
