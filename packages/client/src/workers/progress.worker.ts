/**
 * The progress worker (issue #722): reads the campaign runs and the decks from IndexedDB itself, and runs the progress
 * math (`progression/progress-compute.ts`) on them and on the saves the main thread passes along (they come from the
 * engine worker). It answers with the small result only, so the main thread never measures the history it came from.
 */
import { IdbCampaignStorage } from "../engine/idb-campaign-storage.js";
import { IdbDeckStorage } from "../engine/idb-deck-storage.js";
import { computeProgress, type ProgressCampaigns, type ProgressSaves } from "../progression/progress-compute.js";
import type { ProgressReply, ProgressRequest } from "../progression/progress-client.js";
import { parseRetainedGames, withRetainedGames } from "../progression/retained-progress.js";
import { runProgressOf } from "../progression/run-progress.js";

/** The client compiles with the DOM lib only, so this names the members of the worker global that are used. */
interface WorkerGlobal {
  postMessage(message: ProgressReply): void;
  addEventListener(type: "message", listener: (event: MessageEvent<ProgressRequest>) => void): void;
}
const worker = self as unknown as WorkerGlobal;

// Its imports (the card pool, the cards' scripts) take a while on a slow phone: the client waits for this before it
// times a refresh.
worker.postMessage({ id: 0, result: null, ready: true });

let campaigns: IdbCampaignStorage | null = null;
let decks: IdbDeckStorage | null = null;

worker.addEventListener("message", (event) => {
  const { id, inputs, saves, retained, run } = event.data;
  void (async () => {
    try {
      campaigns ??= new IdbCampaignStorage();
      decks ??= new IdbDeckStorage();
      const [runs, savedDecks] = await Promise.all([campaigns.list().catch(() => null), decks.list().catch(() => [])]);
      const reads = {
        // The saves plus what games removed from history earned, parsed here rather than on the main thread.
        saves: withRetainedGames(saves, parseRetainedGames(retained)) as ProgressSaves,
        campaigns: (runs ?? []) as unknown as ProgressCampaigns,
        campaignsFailed: runs === null,
        decksBuilt: savedDecks.some((deck) => deck.source.kind === "userBuilt"),
      };
      // A run's own measure (the Finale's panel, #1525) answers alone; the whole progress is not worked out for it.
      if (run) worker.postMessage({ id, result: null, run: runProgressOf(inputs, reads, run) });
      else worker.postMessage({ id, result: computeProgress(inputs, reads) });
    } catch {
      worker.postMessage({ id, result: null });
    }
  })();
});
