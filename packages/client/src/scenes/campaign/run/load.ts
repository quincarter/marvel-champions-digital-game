/**
 * The Run screen's load, apart from the scene so its visit contract can be tested: it reads the run, lets an unfolded game that ended without
 * reaching Aftermath be resumed (`routeUnfoldedGame`), and builds the model. Every step runs for ONE request of ONE visit: the request's own
 * signal says whether the game may still be resumed (a retry, or Back and a reopened visit, supersedes it), and the visit's scope is the
 * only way it can navigate, so an old read can never resume a game into the shared store or hand over the new visit.
 */
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import type { LoadOutcome, VisitScope } from "../shared/campaign-screen-host.js";
import type { UnfoldedRoute, UnfoldedRouteGuard } from "../unfolded-game-route.js";

export type RunRead<M> =
  | null
  | "routed"
  /** A finished game was recovered but the Aftermath hand-over was refused: the screen says so and offers Try again; it never offers the mission. */
  | "refused"
  | { readonly campaignId: string; readonly record: CampaignRecord; readonly model: M };

export interface RunLoadDeps<M> {
  readonly runId: string;
  readonly load: (runId: string) => Promise<CampaignRecord | null>;
  /** Resumes a finished game that was never folded; true when it did (the caller draws nothing more). */
  readonly resume: (record: CampaignRecord, guard: UnfoldedRouteGuard) => Promise<UnfoldedRoute>;
  readonly build: (record: CampaignRecord) => M;
  /** Whether the screen is still open (the host's own). */
  readonly open: () => boolean;
}

export function loadRun<M>(
  scope: Pick<VisitScope, "load" | "navigate" | "signal">,
  deps: RunLoadDeps<M>,
): Promise<LoadOutcome<RunRead<M>>> {
  return scope.load("run", async (signal): Promise<RunRead<M>> => {
    const record = await deps.load(deps.runId);
    if (!record) return null;
    const folded = await deps.resume(record, {
      alive: () => !signal.aborted && deps.open(),
      // This REQUEST's signal (it aborts when the visit ends and when a newer request of the same key supersedes this one, e.g. a retry):
      // a resume still queued in the session store for it does nothing (`SessionStore.resume`).
      signal,
      navigate: (go) => scope.navigate(go),
    });
    if (folded.kind === "routed") return "routed";
    if (folded.kind === "refused") return "refused";
    return { campaignId: record.campaignId as string, record, model: deps.build(record) };
  });
}
