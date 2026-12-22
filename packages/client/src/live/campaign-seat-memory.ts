/**
 * "In this campaign I played hero 2" (#1481, docs/online-campaigns.md section 7): the one synced value that gives a player
 * their hero back on any of their devices when a campaign is resumed in a new room. Online copies of a run stay on the device
 * that made them, so this names the seat apart from them. It holds run ids, seat numbers and times, and no room is ever sent it.
 *
 * An entry is only ever replaced by a later one for the same run, so two devices' writes merge run by run.
 */
import type { OnlineMark } from "../campaign/campaign-stamp.js";

export const CAMPAIGN_SEATS_KEY = "mc-campaign-seats";
/** The runs kept, newest first. A device keeps at most 20 online copies; this leaves room for several devices' runs. */
export const MAX_CAMPAIGN_SEATS = 40;
/** The room's own cap on a run id (`MAX_CAMPAIGN_CHARS`). */
const MAX_RUN_CHARS = 80;

export interface CampaignSeat {
  readonly run: string;
  /** The hero's number in the run, from 1. */
  readonly seat: number;
  /** When a device of the player took that seat. */
  readonly at: number;
}

const isSeat = (value: unknown): value is CampaignSeat => {
  const entry = value as Partial<CampaignSeat> | null;
  return (
    typeof entry?.run === "string" &&
    entry.run !== "" &&
    entry.run.length <= MAX_RUN_CHARS &&
    Number.isInteger(entry.seat) &&
    entry.seat! > 0 &&
    Number.isFinite(entry.at)
  );
};

/** The later entry of one run; a tie takes the higher seat, on every device alike. */
const isLater = (a: CampaignSeat, b: CampaignSeat): boolean => (a.at !== b.at ? a.at > b.at : a.seat > b.seat);

/** One entry a run, newest first (then by run id), at most {@link MAX_CAMPAIGN_SEATS}. */
function settled(entries: readonly CampaignSeat[]): CampaignSeat[] {
  const byRun = new Map<string, CampaignSeat>();
  for (const { run, seat, at } of entries) {
    const kept = byRun.get(run);
    if (!kept || isLater({ run, seat, at }, kept)) byRun.set(run, { run, seat, at });
  }
  return [...byRun.values()].sort((a, b) => b.at - a.at || (a.run < b.run ? -1 : 1)).slice(0, MAX_CAMPAIGN_SEATS);
}

export function parseCampaignSeats(raw: unknown): readonly CampaignSeat[] {
  if (typeof raw !== "string") return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? settled(value.filter(isSeat)) : [];
  } catch {
    return [];
  }
}

export const campaignSeatIn = (raw: unknown, run: string): CampaignSeat | null =>
  parseCampaignSeats(raw).find((entry) => entry.run === run) ?? null;

/** Sync's merger: each run keeps its later entry. */
export const mergeCampaignSeats = (a: unknown, b: unknown): string =>
  JSON.stringify(settled([...parseCampaignSeats(a), ...parseCampaignSeats(b)]));

/** The value to write once this player holds `seat` in `run`, dated now even for the same hero: it was played again. Null for a seat that is none. */
export function nextCampaignSeats(raw: unknown, run: string, seat: number, now: number): string | null {
  const entries = parseCampaignSeats(raw);
  const stored = entries.find((entry) => entry.run === run);
  // Later than what it replaces even where the other device's clock runs ahead, or the merge would undo it.
  const next: CampaignSeat = { run, seat, at: stored ? Math.max(now, stored.at + 1) : now };
  return isSeat(next) ? JSON.stringify(settled([next, ...entries])) : null;
}

/**
 * The hero to ask for: the synced seat, or this device's own copy of the run when that was kept later with another hero
 * (played here while the device was not syncing). Without a synced seat, the copy alone decides, as it does without sync.
 */
export function lastSeatOf(online: OnlineMark | undefined, synced: CampaignSeat | null): number | undefined {
  if (synced === null) return online?.seatNumber;
  const copyIsLater = online?.role === "copy" && online.seatNumber !== undefined && online.receivedAt > synced.at;
  return copyIsLater ? online.seatNumber : synced.seat;
}
