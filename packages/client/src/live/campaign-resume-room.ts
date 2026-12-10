/**
 * The Resume panel's input read off a room's state (docs/online-campaigns.md 6.4): who hosts, which copy each
 * participant
 * holds, and which holders are diverged. Pure over `RoomState`, light enough for the lobby to import statically (it
 * pulls in
 * only the comparison, never the copy keeper, the storage or the room): `platform/campaign-room.ts` uses the same
 * function for
 * the hard Start gate.
 */
import type { CampaignStamp } from "../campaign/campaign-stamp.js";
import { resumeStatus, type CampaignHave, type ResumeStatus } from "./campaign-resume.js";
import type { RoomState } from "./room-state.js";

type ResumeRoom = Pick<RoomState, "participants" | "seats" | "campaignHaves" | "settings">;

/** The room participant that hosts, or null before the roster names one. */
export const hostIdOf = (room: Pick<RoomState, "participants">): string | null =>
  room.participants.find((p) => p.role === "host")?.id ?? null;

/**
 * The room's resume status for the bound run, or null when the room plays no campaign or names no host yet.
 * `hostStamp` is this device's own copy when it hosts (fresher than the room's echo of its last `campaign-have`;
 * `undefined`:
 * use the room's).
 */
export function resumeOfRoom(room: ResumeRoom, hostStamp?: CampaignStamp | null): ResumeStatus | null {
  const runId = room.settings?.campaign?.runId;
  const hostId = hostIdOf(room);
  if (runId === undefined || hostId === null) return null;
  const haves: CampaignHave[] = room.campaignHaves.filter((have) => have.from !== hostId);
  const own = room.campaignHaves.find((have) => have.from === hostId);
  if (hostStamp !== undefined)
    haves.push({ from: hostId, stamp: hostStamp, ...(own?.seatHint ? { seatHint: own.seatHint } : {}) });
  else if (own) haves.push(own);
  return resumeStatus({
    hostId,
    haves,
    seats: room.seats.map((seat) => ({ id: seat.id, holder: seat.holder })),
  });
}

/** A holder whose copy is a different line from the table's: the conflict prompt asks about it before it is replaced.
 * */
export interface DivergedHolder {
  readonly holder: string;
  readonly name: string;
  /** The seats this holder holds. */
  readonly seats: readonly string[];
}

/** The seat holders whose copies diverged from the table's, with their display names. */
export function divergedHoldersOf(
  status: ResumeStatus | null,
  room: Pick<RoomState, "participants">,
): readonly DivergedHolder[] {
  if (!status) return [];
  return status.blocks
    .filter((block) => block.reason === "diverged")
    .map((block) => ({
      holder: block.holder,
      name: room.participants.find((p) => p.id === block.holder)?.name ?? "",
      seats: block.seats,
    }));
}
