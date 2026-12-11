/**
 * Main's half of the campaign preflight (#884, docs/host-migration.md 2.14), kept free of the app's storage and session so it
 * is testable: `platform/live-watch.ts` and `platform/campaign-room.ts` supply the real effects.
 */
import type { CampaignHandover, HandoverCheck } from "./campaign-handover.js";
import type { LiveRoomIn } from "./live-room-protocol.js";
import type { RoomState } from "./room-state.js";

/**
 * Records a preflight's outcome as the hand-over status the campaign screens show: a refusal says why this device did not take
 * the room over, and a later pass clears that same run's refusal. A room not bound to a run (`runId` undefined) records nothing.
 */
export function recordPreflight(
  check: HandoverCheck | null,
  runId: string | undefined,
  current: CampaignHandover,
  setHandover: (next: CampaignHandover) => void,
): void {
  if (!runId) return;
  // `no-copy` is only a wait for the room's copy, not something to show.
  if (check && !check.ok) {
    if (check.reason !== "no-copy") setHandover({ status: "refused", runId, reason: check.reason });
    return;
  }
  if (current.status === "refused" && current.runId === runId) setHandover({ status: "idle" });
}

/**
 * Answers a worker's `room-campaign-preflight` with the request's own id. A check that throws sends no answer: the worker's
 * claim then times out into a refusal (`campaign-check`) and never goes out.
 */
export async function answerCampaignPreflight(
  request: { readonly id: number; readonly state: RoomState },
  check: (state: RoomState) => Promise<HandoverCheck | null>,
  post: (message: LiveRoomIn) => void,
): Promise<void> {
  try {
    const result = await check(request.state);
    post({ kind: "room-campaign-preflight-result", id: request.id, check: result });
  } catch {
    // No answer, on purpose.
  }
}
