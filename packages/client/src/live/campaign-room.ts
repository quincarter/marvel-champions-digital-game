/**
 * The plain logic of a room that plays a campaign run (docs/online-campaigns.md §4.2): the seats of a run, the lobby's
 * campaign summary, the mods the run needs, the checks before a start, and the copy of the run sent to guests.
 * No DOM, no workers, nothing from `platform/`: the room screens and `platform/room.ts` call these.
 */
import { type AllowedMods, modAllowed } from "@mc/sync-worker/room-content-protocol";
import { MAX_LOG_BYTES, type LobbySeatSpec } from "@mc/sync-worker/room-protocol";
import { currentNodeIdOf } from "../view/campaign-issue-pick.js";
import type { PackRuntime } from "../packs/pack-runtime.js";
import type { CampaignRecord } from "../engine/campaign-storage.js";
import { runPacksOf } from "../campaign/run-packs.js";
import { stampOf, type OnlineMark } from "../campaign/campaign-stamp.js";
import { seatDecksWithoutNames } from "../campaign/seat-deck-source.js";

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
  /** The issue played next, or the "chosen in the Briefing" label; absent only means unknown, never finished. */
  readonly issue?: string;
  /** The campaign is over (won or lost): the one state with nothing left to open. */
  readonly finished?: true;
  /** The issue was played to the end and this result waits to be recorded (issue #1568); see the Worker's `LobbyCampaign`. */
  readonly toRecord?: "win" | "loss";
  readonly heroes: readonly string[];
}

/**
 * The room's display summary of a run: its id, campaign, name, heroes and where it stands. An active run names its next
 * issue even before the Briefing composes it (`record.attempt` is null for a fresh or just folded run): the composed
 * attempt's node, else the position's next node (what `currentNodeIdOf` reads), else, for a choice graph that has not drawn
 * one, `names.choiceLabel`. A run that is not active is `finished`.
 */
export function lobbyCampaignOf(
  record: Pick<CampaignRecord, "id" | "campaignId" | "name" | "seats" | "attempt" | "position" | "status">,
  names: {
    readonly heroName: (identityCardId: string) => string;
    /** The display name of an issue (campaign node); undefined or empty leaves `issue` off. */
    readonly issueName: (nodeId: string) => string | undefined;
    /** What a choice graph's next issue is called before it is picked. */
    readonly choiceLabel: string;
    /** The result of `issue`'s game waiting to be recorded, when it was played to the end and not folded (issue #1568). */
    readonly toRecord?: (runId: string) => "win" | "loss" | null;
  },
): LobbyCampaignSummary {
  const finished = record.status !== "active";
  const nodeId = currentNodeIdOf(record);
  const issue = finished ? undefined : nodeId ? names.issueName(nodeId) : names.choiceLabel;
  const toRecord = finished || !issue ? null : (names.toRecord?.(record.id) ?? null);
  return {
    runId: record.id,
    campaignId: record.campaignId as string,
    name: clip(record.name),
    ...(issue ? { issue: clip(issue) } : {}),
    ...(finished ? { finished: true as const } : {}),
    ...(toRecord ? { toRecord } : {}),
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
  /** The mods the lobby has. */
  readonly mods: readonly { readonly id: string }[];
  /** The only mods the server lets rooms use; null for any. */
  readonly modsAllowed: AllowedMods;
}

/** The run's mods this server doesn't let the room use. One the lobby had before the rule stays usable. */
export function campaignModsRefused(
  record: Parameters<typeof campaignRoomMods>[0],
  room: Pick<CampaignStartRoom, "mods" | "modsAllowed">,
): string[] {
  const usable = (id: string): boolean => modAllowed(room.modsAllowed, id) || room.mods.some((mod) => mod.id === id);
  return campaignRoomMods(record).flatMap(({ id }) => (usable(id) ? [] : [id]));
}

export type CampaignStartBlock =
  | { readonly reason: "not-host" }
  | { readonly reason: "no-issue" }
  | { readonly reason: "seats-changed" }
  | { readonly reason: "server-mods" }
  | { readonly reason: "unfilled"; readonly seatIds: readonly string[] };

/**
 * Why the room cannot open the Briefing / start the issue yet, or null when it can. Checked in this order: only the
 * host starts; the run needs a composed issue (`record.attempt`); the room's seats are still the run's heroes (same
 * count, same ids in order); the server allows the run's mods; every seat is held.
 */
export function campaignStartBlock(
  record: Pick<CampaignRecord, "seats" | "attempt" | "pack" | "heroPacks" | "houseRulePacks">,
  room: CampaignStartRoom,
): CampaignStartBlock | null {
  if (room.role !== "host") return { reason: "not-host" };
  if (!record.attempt) return { reason: "no-issue" };
  const sameSeats =
    room.seats.length === record.seats.length &&
    record.seats.every((seat, index) => room.seats[index]!.id === campaignSeatId(seat.seatNumber));
  if (!sameSeats) return { reason: "seats-changed" };
  if (campaignModsRefused(record, room).length > 0) return { reason: "server-mods" };
  const open = room.seats.filter((seat) => !seat.holder).map((seat) => seat.id);
  return open.length > 0 ? { reason: "unfilled", seatIds: open } : null;
}

type PackRef = Pick<PackRuntime, "id" | "version" | "name">;

/** A pack as the copy carries it: its id, version and name, with nothing a guest does not have installed. */
const refOf = (pack: PackRef): PackRuntime =>
  ({
    id: pack.id,
    version: pack.version,
    name: pack.name,
    requires: [],
    cards: [],
    abilities: {},
    decks: [],
  }) as PackRuntime;

/**
 * The run as the copy carries it: the whole log, but each carried pack (`pack`, `heroPacks`, `houseRulePacks`) reduced to
 * its id, version and name. Guests have the packs (the lobby's mods check), and `hydrateCampaignRecord` puts them back from
 * what is installed; the packs' cards are what would otherwise make a modded run too large for one message. The seats'
 * decks go without the names their owners typed, as a shared game's do.
 */
export function projectedCampaignRecord(record: CampaignRecord): CampaignRecord {
  const { pack, heroPacks, houseRulePacks, seatDecks, ...rest } = record;
  return {
    ...rest,
    ...(seatDecks ? { seatDecks: seatDecksWithoutNames(seatDecks) } : {}),
    ...(pack ? { pack: { ...pack, packs: pack.packs.map(refOf) } } : {}),
    ...(heroPacks ? { heroPacks: heroPacks.map(refOf) } : {}),
    ...(houseRulePacks ? { houseRulePacks: houseRulePacks.map(refOf) } : {}),
  };
}

/**
 * A guest's read of a copied run: each pack the copy names is swapped for the installed pack of the same id and version
 * (its cards and names), and one that is not installed stays an empty reference, so the log still reads without that
 * pack's cards.
 */
export function hydrateCampaignRecord(record: CampaignRecord, installed: readonly PackRuntime[]): CampaignRecord {
  const full = (pack: PackRuntime): PackRuntime =>
    installed.find((have) => have.id === pack.id && have.version === pack.version) ?? pack;
  const { pack, heroPacks, houseRulePacks, ...rest } = record;
  return {
    ...rest,
    ...(pack ? { pack: { ...pack, packs: (pack.packs ?? []).map(full) } } : {}),
    ...(heroPacks ? { heroPacks: heroPacks.map(full) } : {}),
    ...(houseRulePacks ? { houseRulePacks: houseRulePacks.map(full) } : {}),
  };
}

/** The message a copy rides in, as `GameRoom` receives it (the record is escaped a second time inside it). */
export function campaignCopyBytes(copy: { runId: string; rev: number; record: string }): number {
  const message = JSON.stringify({ v: 1, ch: "room", kind: "campaign-copy", ...copy });
  return new TextEncoder().encode(message).length;
}

/** Whether the copy fits the room's one-message limit (`MAX_LOG_BYTES`, like `start`). */
export const campaignCopyFits = (copy: { runId: string; rev: number; record: string }): boolean =>
  campaignCopyBytes(copy) <= MAX_LOG_BYTES;

/**
 * The portable revision a record carries in the room: the `rev` of its stamp (`stampOf`, docs/online-campaigns.md 6.2), which
 * counts writes on one host's line and survives a change of host. For a run with no `online` mark it is `line.rev`, and
 * the local `revision` (the counter the storage advances on every write; 0 before revisions existed) only for a run
 * written before `line` existed.
 */
export function campaignRevOf(
  record: Pick<CampaignRecord, "id" | "revision" | "writeId" | "line"> & { online?: OnlineMark },
): number {
  return stampOf({ ...record, id: record.id as string, revision: record.revision ?? 0, writeId: record.writeId ?? "" })
    .rev;
}

/**
 * The `campaign-copy` message body: the run's projection as JSON (`projectedCampaignRecord`). `rev` is the stamp's `rev`
 * (`campaignRevOf`). `updatedAt` is not used: it is a clock that can repeat, a status change leaves it alone, and mixing it
 * with revisions would let a legacy record's huge value outrank every later revision.
 */
export function campaignCopyOf(record: CampaignRecord): { runId: string; rev: number; record: string } {
  return {
    runId: record.id as string,
    rev: campaignRevOf(record),
    record: JSON.stringify(projectedCampaignRecord(record)),
  };
}
