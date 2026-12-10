/**
 * The optional rewards of one seat, read from the host's run copy (`campaign-copy`: the run as JSON). A guest holds no writable
 * record, but the copy carries each seat's grants: an `optional` one is a card the player may put in the deck or leave out
 * (`leftOut` says it is out now). Reading is tolerant: a copy that does not parse or lacks the seat gives no rewards, and the page
 * simply shows none. One parse per copy revision.
 */
export interface SeatReward {
  readonly cardId: string;
  /** The copy is in the deck now. */
  readonly included: boolean;
}

interface CopyGrant {
  readonly cardId?: unknown;
  readonly optional?: unknown;
  readonly leftOut?: unknown;
}
interface CopySeat {
  readonly seatNumber?: unknown;
  readonly grants?: unknown;
}

let memo: { readonly key: string; readonly seats: ReadonlyMap<number, readonly SeatReward[]> } | null = null;

function parse(record: string): ReadonlyMap<number, readonly SeatReward[]> {
  const seats = new Map<number, readonly SeatReward[]>();
  try {
    const parsed = JSON.parse(record) as { readonly seats?: unknown };
    if (!Array.isArray(parsed.seats)) return seats;
    for (const seat of parsed.seats as CopySeat[]) {
      if (typeof seat?.seatNumber !== "number" || !Array.isArray(seat.grants)) continue;
      const rewards = (seat.grants as CopyGrant[]).flatMap((grant): SeatReward[] =>
        grant?.optional === true && typeof grant.cardId === "string"
          ? [{ cardId: grant.cardId, included: grant.leftOut !== true }]
          : [],
      );
      if (rewards.length > 0) seats.set(seat.seatNumber, rewards);
    }
  } catch {
    // A copy that is not a run: no rewards to show.
  }
  return seats;
}

/** The seat's optional rewards in the copy (`runId`, `rev` and `record` as `RoomState.campaignCopy` carries them). */
export function rewardsOfCopy(
  copy: { readonly runId: string; readonly rev: number; readonly record: string } | null,
  seatNumber: number,
): readonly SeatReward[] {
  if (!copy) return [];
  const key = `${copy.runId}:${copy.rev}:${copy.record.length}`;
  if (memo?.key !== key) memo = { key, seats: parse(copy.record) };
  return memo.seats.get(seatNumber) ?? [];
}
