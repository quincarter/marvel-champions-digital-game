/**
 * The Resume panel's logic (docs/online-campaigns.md 6.2 to 6.5): for a room bound to a campaign run, what copy each
 * participant holds against the table's, which holders block Start, and which seat a device asks for again.
 *
 * Input is the room's `campaign-have` messages (one per participant, memory only) and the lobby's seats. The table's
 * copy
 * is the host's: the host writes the run, and a resume never writes a line another holder has a newer descendant of
 * unless the host confirms it. "Newest" comes from `newestHolder`, so a later host migration (#884) uses the same
 * answer.
 * Pure: no imports from the room, the storage or the DOM.
 */
import {
  compareStamps,
  newestHolder,
  type CampaignStamp,
  type NewestHolders,
  type OnlineMark,
} from "../campaign/campaign-stamp.js";

/** One participant's latest `campaign-have` (`from` is the id the room stamped). */
export interface CampaignHave {
  readonly from: string;
  /** `null`: the participant holds no copy of the run. */
  readonly stamp: CampaignStamp | null;
  readonly seatHint?: string;
}

/** A lobby seat and who holds it (`null`: empty). */
export interface ResumeSeat {
  readonly id: string;
  readonly holder: string | null;
}

/**
 * How a participant's copy stands against the table's (the host's):
 * `current` equal; `catching-up` behind the table's (the relayed copy will replace it); `newer` ahead of the table's;
 * `diverged` another line; `none` holds no copy; `unknown` no `campaign-have` heard yet.
 */
export type CopyStanding = "current" | "catching-up" | "newer" | "diverged" | "none" | "unknown";

export interface SeatResume {
  readonly seat: string;
  /** `null`: the seat is empty (there is no standing). */
  readonly holder: string | null;
  readonly standing: CopyStanding | null;
  /** The seat this holder's device held last time, when it differs from the one it holds now or nothing is held. */
  readonly seatHint?: string;
}

/** A holder that keeps Start blocked until the host chooses (6.5). */
export interface StartBlock {
  readonly holder: string;
  readonly reason: "newer" | "diverged" | "waiting";
  /** The seats this holder holds. */
  readonly seats: readonly string[];
}

export interface ResumeStatus {
  /** `newestHolder` over every have, the host's included. */
  readonly newest: NewestHolders;
  readonly seats: readonly SeatResume[];
  readonly blocks: readonly StartBlock[];
  /**
   * Start is blocked while any holder's copy is newer than or diverged from the table's, or a seat holder has not yet
   * announced its copy (`waiting`).
   */
  readonly blocked: boolean;
  /** Who holds the newest line when the host does not (the "Hand the table to" candidates), in input order. */
  readonly handTo: readonly string[];
  /** The host's own copy is behind a holder's: the host cannot start without a choice. */
  readonly hostBehind: boolean;
  /** The standing of one participant (also for a participant with no seat, as the host). */
  standingOf(id: string): CopyStanding;
}

export interface ResumeInput {
  /** The participant that hosts the room (its copy is the table's). */
  readonly hostId: string;
  /** The haves for the bound run only (the room drops another run's). */
  readonly haves: readonly CampaignHave[];
  readonly seats: readonly ResumeSeat[];
}

function standing(have: CampaignHave | undefined, table: CampaignStamp | null, isHost: boolean): CopyStanding {
  if (!have) return "unknown";
  if (have.stamp === null) return "none";
  if (isHost) return "current";
  // The host holds no copy of what a guest has (a newly opened run): the guest's is the newer one.
  if (table === null) return "newer";
  switch (compareStamps(have.stamp, table)) {
    case "equal":
      return "current";
    case "behind":
      return "catching-up";
    case "ahead":
      return "newer";
    case "diverged":
      return "diverged";
  }
}

export function resumeStatus(input: ResumeInput): ResumeStatus {
  // The last have per participant wins.
  const byId = new Map<string, CampaignHave>();
  for (const have of input.haves) byId.set(have.from, have);
  const table = byId.get(input.hostId)?.stamp ?? null;
  const newest = newestHolder([...byId.values()].map((h) => ({ id: h.from, stamp: h.stamp })));
  const standingOf = (id: string): CopyStanding => standing(byId.get(id), table, id === input.hostId);

  const seats: SeatResume[] = input.seats.map((seat) => {
    if (seat.holder === null) return { seat: seat.id, holder: null, standing: null };
    const hint = byId.get(seat.holder)?.seatHint;
    return {
      seat: seat.id,
      holder: seat.holder,
      standing: standingOf(seat.holder),
      ...(hint !== undefined && hint !== seat.id ? { seatHint: hint } : {}),
    };
  });

  const seatsOf = (holder: string): string[] => input.seats.filter((s) => s.holder === holder).map((s) => s.id);
  const blocks: StartBlock[] = [];
  // Every non-host seat holder answers first (a null stamp is an answer: "no copy"); a watcher (no seat) neither plays
  // nor
  // blocks. `input.haves` is the bound run's, so a seat that changed hands waits for its new holder's have.
  const holders = new Set<string>();
  for (const seat of input.seats) if (seat.holder !== null && seat.holder !== input.hostId) holders.add(seat.holder);
  for (const holder of holders) {
    const kind = standingOf(holder);
    if (kind === "unknown") blocks.push({ holder, reason: "waiting", seats: seatsOf(holder) });
    else if (kind === "newer" || kind === "diverged") blocks.push({ holder, reason: kind, seats: seatsOf(holder) });
  }

  const hostBehind = newest.behind.includes(input.hostId);
  const handTo =
    hostBehind || (table === null && newest.newest !== null)
      ? newest.newestIds.filter((id) => id !== input.hostId)
      : [];
  return { newest, seats, blocks, blocked: blocks.length > 0, handTo, hostBehind, standingOf };
}

/**
 * The lobby seat a device asks for again: the seat its stored copy remembers (`online.seatNumber`, the last seat it
 * held in
 * a bound room), when that seat is still free. `seatIdOf` turns the number into the room's seat id (`campaignSeatId`).
 * `null`: nothing remembered, or the seat is taken or not in this lobby.
 */
export function seatToRequest(
  online: OnlineMark | undefined,
  seats: readonly ResumeSeat[],
  seatIdOf: (seatNumber: number) => string,
): string | null {
  const number = online?.seatNumber;
  if (number === undefined) return null;
  const id = seatIdOf(number);
  const seat = seats.find((s) => s.id === id);
  return seat && seat.holder === null ? id : null;
}

/** The seat hint a device sends in its `campaign-have`: the id of the seat its copy remembers, with no free-seat check.
 * */
export function seatHintOf(
  online: OnlineMark | undefined,
  seatIdOf: (seatNumber: number) => string,
): string | undefined {
  const number = online?.seatNumber;
  return number === undefined ? undefined : seatIdOf(number);
}
