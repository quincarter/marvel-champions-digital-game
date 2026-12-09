/**
 * The plain logic of a room that plays a campaign run (docs/online-campaigns.md §4.2): the seats of a run, the lobby's
 * campaign summary, the mods the run needs, the checks before a start, and the copy of the run sent to guests.
 * No DOM, no workers, nothing from `platform/`: the room screens and `platform/room.ts` call these.
 */
import type { LobbySeatSpec } from "@mc/sync-worker/room-protocol";
import type { CampaignRecord } from "../engine/campaign-storage.js";
import { runPacksOf } from "../campaign/run-packs.js";

/** The room's own limit on a label or a name (`room-protocol`: opaque strings of at most 80 characters). */
export const CAMPAIGN_ROOM_TEXT_MAX = 80;

const clip = (text: string): string =>
  text.length > CAMPAIGN_ROOM_TEXT_MAX ? text.slice(0, CAMPAIGN_ROOM_TEXT_MAX) : text;

/** Stable seat id for a campaign seat number (the campaign log's seat numbers are 1-based and survive a hero switch). */
export const campaignSeatId = (seatNumber: number): string => `h${seatNumber}`;

/**
 * One lobby seat per campaign seat, in `record.seats` order. Seat n of the room plays engine player p<n>, as
 * `seatMappingOf` in `platform/room.ts` writes it (index + 1). That matches the game because `launchConfig` ->
 * `campaignLaunchConfig` builds `players` from `start.input.seats`, which the runner takes from the log's `seats` in
 * order (`campaign/runner.ts`), so list position n is player p<n> even if seat numbers have gaps.
 */
export function campaignSeatsOf(
  record: Pick<CampaignRecord, "seats">,
  heroName: (identityCardId: string) => string,
): LobbySeatSpec[] {
  return record.seats.map((seat, index) => ({
    id: campaignSeatId(seat.seatNumber),
    label: clip(heroName(seat.identityCardId as string)),
    player: `p${index + 1}`,
  }));
}

/** What the room shows of the run it is playing (display only; the same shape `LobbyCampaign` has in room-protocol). */
export interface LobbyCampaignSummary {
  readonly runId: string;
  readonly campaignId: string;
  readonly name: string;
  readonly issue?: string;
  readonly heroes: string[];
}

/** The room's display summary of a run: its id, campaign, name, the composed issue (when named) and its heroes. */
export function lobbyCampaignOf(
  record: Pick<CampaignRecord, "id" | "campaignId" | "name" | "seats" | "attempt">,
  names: {
    readonly heroName: (identityCardId: string) => string;
    /** The display name of an issue (campaign node); undefined or empty leaves `issue` off. */
    readonly issueName: (nodeId: string) => string | undefined;
  },
): LobbyCampaignSummary {
  const issue = record.attempt ? names.issueName(record.attempt.nodeId) : undefined;
  return {
    runId: record.id,
    campaignId: record.campaignId as string,
    name: clip(record.name),
    ...(issue ? { issue: clip(issue) } : {}),
    heroes: record.seats.map((seat) => clip(names.heroName(seat.identityCardId as string))),
  };
}

/**
 * The packs a run carries as the lobby's allowed mods: `runPacksOf` (the campaign's own, then its heroes') plus the
 * locked house-rule packs, each id once. Same union as `carriedPacksOf` in `campaign-service.ts` (not exported there,
 * and that module is heavy for plain logic): keep the two in step.
 */
export function campaignRoomMods(
  record: Pick<CampaignRecord, "pack" | "heroPacks" | "houseRulePacks">,
): { id: string; version: string }[] {
  const seen = new Set<string>();
  const mods: { id: string; version: string }[] = [];
  for (const pack of [...runPacksOf(record), ...(record.houseRulePacks ?? [])]) {
    if (seen.has(pack.id)) continue;
    seen.add(pack.id);
    mods.push({ id: pack.id, version: pack.version });
  }
  return mods;
}

/** The part of the room's state a start check reads. */
export interface CampaignStartRoom {
  readonly role: "none" | "host" | "guest";
  readonly seats: readonly { readonly id: string; readonly holder: string | null; readonly label?: string }[];
}

export type CampaignStartBlock =
  | { readonly reason: "not-host" }
  | { readonly reason: "no-issue" }
  | { readonly reason: "seats-changed" }
  | { readonly reason: "unfilled"; readonly seatIds: readonly string[] };

/**
 * Why the room cannot open the Briefing / start the issue yet, or null when it can. Checked in this order: only the
 * host starts; the run needs a composed issue (`record.attempt`); the room's seats are still the run's heroes (same
 * count, same ids in order); every seat is held.
 */
export function campaignStartBlock(
  record: Pick<CampaignRecord, "seats" | "attempt">,
  room: CampaignStartRoom,
): CampaignStartBlock | null {
  if (room.role !== "host") return { reason: "not-host" };
  if (!record.attempt) return { reason: "no-issue" };
  const sameSeats =
    room.seats.length === record.seats.length &&
    record.seats.every((seat, index) => room.seats[index]!.id === campaignSeatId(seat.seatNumber));
  if (!sameSeats) return { reason: "seats-changed" };
  const open = room.seats.filter((seat) => !seat.holder).map((seat) => seat.id);
  return open.length > 0 ? { reason: "unfilled", seatIds: open } : null;
}

/**
 * The `campaign-copy` message body: the run as JSON. `rev` is the record's `revision`, the counter the storage advances
 * on every write (monotonic; a record stored before revisions reads as 0, as the storage does). `updatedAt` is not
 * used: it is a clock that can repeat, a status change leaves it alone, and mixing it with revisions would let a
 * legacy record's huge value outrank every later revision.
 */
export function campaignCopyOf(record: CampaignRecord): { runId: string; rev: number; record: string } {
  return { runId: record.id as string, rev: record.revision ?? 0, record: JSON.stringify(record) };
}
