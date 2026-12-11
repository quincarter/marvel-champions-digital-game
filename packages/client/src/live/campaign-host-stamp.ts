/**
 * The host's own newest stamp for the bound run, readable from a screen without importing the platform layer
 * (`platform/campaign-room.ts` registers the reader; before it loads, or on a guest, nothing is read and the room's
 * `campaign-have` stands). The lobby's Start gate and the hard gate then compare guests' copies against the same stamp.
 */
import type { CampaignStamp } from "../campaign/campaign-stamp.js";

type Reader = (runId: string) => CampaignStamp | null | undefined;
let reader: Reader | null = null;

/** Registers the source of the host's stamp (the campaign room module); returns the unregister. */
export function setHostStampReader(next: Reader): () => void {
  reader = next;
  return () => {
    if (reader === next) reader = null;
  };
}

/** The host's own newest stamp for `runId`, or `undefined` before it has said one (or when no reader is set). */
export const hostStampOf = (runId: string | undefined): CampaignStamp | null | undefined =>
  runId === undefined || reader === null ? undefined : reader(runId);
