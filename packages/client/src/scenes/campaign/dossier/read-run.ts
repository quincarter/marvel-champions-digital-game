/**
 * The Dossier's first step: read the run and, when it holds a finished game that never reached Aftermath (issue #265), send the
 * player there. It runs as one request of the host's visit-scoped `load`, and `signal` is that request's own: a request that was
 * superseded (a Retry) or whose visit ended is aborted, so it neither resumes the finished game into the shared session nor
 * navigates (`routeUnfoldedGame` hands the signal to the session's queued resume).
 */
import type { CampaignRecord } from "../../../engine/campaign-storage.js";

export type RunRead =
  | { readonly kind: "notFound" }
  /** The request ended (superseded or visit over), or the player was sent to Aftermath: nothing more to draw. */
  | { readonly kind: "routed" }
  /**
   * A finished game was recovered but the hand-over to Aftermath was refused: the screen says so with Try again (which reads again and
   * re-asks only the hand-over) and never offers the finished mission.
   */
  | { readonly kind: "refused" }
  | { readonly kind: "record"; readonly record: CampaignRecord };

export interface RunReadDeps {
  readonly load: (runId: string) => Promise<CampaignRecord | null>;
  readonly route: (
    record: CampaignRecord,
    signal: AbortSignal,
  ) => Promise<{ readonly kind: "none" | "routed" | "refused" }>;
}

export async function readRun(deps: RunReadDeps, runId: string, signal: AbortSignal): Promise<RunRead> {
  const record = await deps.load(runId);
  if (signal.aborted) return { kind: "routed" };
  if (!record) return { kind: "notFound" };
  const route = await deps.route(record, signal);
  if (signal.aborted || route.kind === "routed") return { kind: "routed" };
  if (route.kind === "refused") return { kind: "refused" };
  return { kind: "record", record };
}

/**
 * The room's copy of a run, for a guest's read-only Dossier: the record parsed from `RoomState.campaignCopy` when it is the run
 * asked for. Storage is not read and nothing is routed (a guest's device has no game of this run to recover).
 */
export function readRoomCopy(
  copy: { readonly runId: string; readonly record: string } | null,
  runId: string,
  parse: (copy: { readonly record: string }) => CampaignRecord | null,
): RunRead {
  const record = copy && copy.runId === runId ? parse(copy) : null;
  return record ? { kind: "record", record } : { kind: "notFound" };
}
