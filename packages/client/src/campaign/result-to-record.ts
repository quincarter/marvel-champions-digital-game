/**
 * Issue #1568: keeps the host's "result to record" (`room-binding.ts`'s `resultToRecord`) in step with the bound run. Each record
 * the room is sent or adopts is read against the device's saves (`unfoldedResultOf`); only the newest read lands, and only while
 * the room is still bound to that run. Plain dependencies, so it is tested without a room or storage.
 */
import type { CampaignRecord, CampaignSummary } from "../engine/campaign-storage.js";
import type { SaveMeta } from "../engine/game-storage.js";
import type { ResultToRecord } from "./room-binding.js";
import { unfoldedResultOf, type UnfoldedResult } from "./unfolded-game.js";

export interface ResultToRecordDeps {
  readonly listSaves: () => Promise<readonly SaveMeta[]>;
  /** The run the room is bound to now, or null. */
  readonly boundRunId: () => string | null;
  /** The result to record held now. */
  readonly current: () => ResultToRecord | null;
  readonly set: (next: ResultToRecord | null) => void;
}

export interface ResultToRecordReader {
  /**
   * Reads `record` again; resolves once its answer has landed or been dropped. A held result for another of the run's issues
   * (the fold moved the run on) is cleared at once, before the call returns, so the lobby never names the next issue as won.
   */
  readonly refresh: (record: CampaignRecord) => Promise<void>;
  /** Drops any read in flight and clears the result (the room plays no run any more). */
  readonly clear: () => void;
}

export function createResultToRecordReader(deps: ResultToRecordDeps): ResultToRecordReader {
  let reads = 0;
  return {
    async refresh(record) {
      const read = ++reads;
      const held = deps.current();
      if (held && held.runId === record.id && held.nodeId !== record.attempt?.nodeId) deps.set(null);
      let result: ReturnType<typeof unfoldedResultOf> = null;
      try {
        result = unfoldedResultOf(record, await deps.listSaves());
      } catch {
        // The saves could not be read: say nothing rather than something wrong; the Briefing still folds the game.
      }
      // A newer record was read meanwhile, or the room moved to another run (or none): this answer is about the past.
      if (read !== reads || deps.boundRunId() !== record.id) return;
      const nodeId = record.attempt?.nodeId;
      deps.set(result && nodeId ? { runId: record.id, nodeId, result } : null);
    },
    clear() {
      reads += 1;
      deps.set(null);
    },
  };
}

/**
 * The run picker's notes (issue #1568): each run in progress whose issue was played to the end and whose result waits to be
 * folded, so its row does not read as if that issue were still to play. Saves that cannot be read, or a run that cannot be,
 * only lose the note: the runs are still listed and can be chosen.
 */
export async function resultsToRecordOf(
  summaries: readonly CampaignSummary[],
  deps: {
    readonly listSaves: () => Promise<readonly SaveMeta[]>;
    /** A plain read of the stored run: never one that opens it. */
    readonly loadRecord: (id: string) => Promise<CampaignRecord | null>;
  },
): Promise<Map<string, UnfoldedResult>> {
  const found = new Map<string, UnfoldedResult>();
  const active = summaries.filter((summary) => summary.status === "active");
  if (active.length === 0) return found;
  const saves = await deps.listSaves().catch(() => null);
  if (!saves) return found;
  for (const summary of active) {
    const record = await deps.loadRecord(summary.id).catch(() => null);
    const result = record ? unfoldedResultOf(record, saves) : null;
    if (result) found.set(summary.id, result);
  }
  return found;
}
