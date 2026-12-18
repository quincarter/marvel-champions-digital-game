/**
 * Which campaign run this device's room is bound to, as a plain synchronous value the campaign screens can read without
 * importing any room code (single player and offline play never load `platform/room.ts`). `platform/campaign-room.ts`
 * keeps it in step with the room's state once that module is loaded; until then it is null.
 */
import type { BetweenHostControls, BetweenHostStarter } from "./between-session.js";

let bound: string | null = null;

/** The run the room is bound to, or null (no room, or a room that plays no campaign). */
export const roomBoundRunId = (): string | null => bound;

export function setRoomBoundRunId(runId: string | null): void {
  bound = runId;
}

let tooLarge = false;
const tooLargeListeners = new Set<(tooLarge: boolean) => void>();

/**
 * True while the host's newest campaign log is too large for the room's single message, so guests cannot read it: the
 * lobby shows "the log is too large to share". It clears when a later copy fits (or the room's campaign ends).
 */
export const campaignCopyTooLarge = (): boolean => tooLarge;

export function setCampaignCopyTooLarge(next: boolean): void {
  if (tooLarge === next) return;
  tooLarge = next;
  for (const listener of [...tooLargeListeners]) listener(next);
}

/** Calls `listener` whenever the flag changes; returns the unsubscribe. */
export function onCampaignCopyTooLarge(listener: (tooLarge: boolean) => void): () => void {
  tooLargeListeners.add(listener);
  return () => void tooLargeListeners.delete(listener);
}

/** The bound run's issue already played to the end whose result waits to be folded (issue #1568), on the host only. */
export interface ResultToRecord {
  readonly runId: string;
  /** The issue that was played: once the fold moves the run on, the result is no longer this run's to record. */
  readonly nodeId: string;
  readonly result: "win" | "loss";
}

let toRecord: ResultToRecord | null = null;
const toRecordListeners = new Set<() => void>();

/**
 * The host's bound run has a finished game the log has not folded yet (the table left Game over without Continue the
 * campaign): its lobby says the result is waiting to be recorded, which Open the Briefing does, rather than naming the played
 * issue as the next one. Null otherwise.
 */
export const resultToRecord = (): ResultToRecord | null => toRecord;

export function setResultToRecord(next: ResultToRecord | null): void {
  if (toRecord?.runId === next?.runId && toRecord?.nodeId === next?.nodeId && toRecord?.result === next?.result) return;
  toRecord = next;
  for (const listener of [...toRecordListeners]) listener();
}

/** Calls `listener` whenever the result to record changes; returns the unsubscribe. */
export function onResultToRecord(listener: () => void): () => void {
  toRecordListeners.add(listener);
  return () => void toRecordListeners.delete(listener);
}

let betweenStarter: BetweenHostStarter | null = null;

/**
 * The host driver's starter for a room-bound run's between-scenarios steps (`live/campaign-between-host.ts`), or null when
 * no room is bound (single player and offline play never set it, so the driver is never loaded for them).
 */
export const betweenHostStarter = (): BetweenHostStarter | null => betweenStarter;

export function setBetweenHostStarter(starter: BetweenHostStarter | null): void {
  betweenStarter = starter;
}

let betweenControls: BetweenHostControls | null = null;

/** The host's between-scenarios controls (propose, lock, answer for a seat, hand a seat on), or null off the room's host. */
export const betweenHostControls = (): BetweenHostControls | null => betweenControls;

export function setBetweenHostControls(controls: BetweenHostControls | null): void {
  betweenControls = controls;
}
