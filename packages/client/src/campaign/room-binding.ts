/**
 * Which campaign run this device's room is bound to, as a plain synchronous value the campaign screens can read without
 * importing any room code (single player and offline play never load `platform/room.ts`). `platform/campaign-room.ts`
 * keeps it in step with the room's state once that module is loaded; until then it is null.
 */
let bound: string | null = null;

/** The run the room is bound to, or null (no room, or a room that plays no campaign). */
export const roomBoundRunId = (): string | null => bound;

export function setRoomBoundRunId(runId: string | null): void {
  bound = runId;
}
