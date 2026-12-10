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

interface Parsed {
  readonly seats: ReadonlyMap<number, readonly SeatReward[]>;
  /** Where the run stands (`position.nextNodeId`): changes when a new issue's steps begin. */
  readonly node: string;
}

let memo: { readonly key: string; readonly parsed: Parsed } | null = null;

function parse(record: string): Parsed {
  const seats = new Map<number, readonly SeatReward[]>();
  let node = "";
  try {
    const parsed = JSON.parse(record) as {
      readonly seats?: unknown;
      readonly position?: { readonly nextNodeId?: unknown };
    };
    if (typeof parsed.position?.nextNodeId === "string") node = parsed.position.nextNodeId;
    if (!Array.isArray(parsed.seats)) return { seats, node };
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
  return { seats, node };
}

const parsedOf = (copy: { readonly runId: string; readonly rev: number; readonly record: string }): Parsed => {
  const key = `${copy.runId}:${copy.rev}:${copy.record.length}`;
  if (memo?.key !== key) memo = { key, parsed: parse(copy.record) };
  return memo.parsed;
};

/** Where the run's copy says it stands (an issue's node), "" when it does not say; one parse per copy revision. */
export const nodeOfCopy = (
  copy: { readonly runId: string; readonly rev: number; readonly record: string } | null,
): string => (copy ? parsedOf(copy).node : "");

/**
 * The seat's optional rewards in the copy (`copy` as `RoomState.campaignCopy` carries it). A copy of another run than `runId`
 * (the bound run the between state is for) is ignored.
 */
export function rewardsOfCopy(
  copy: { readonly runId: string; readonly rev: number; readonly record: string } | null,
  seatNumber: number,
  runId?: string,
): readonly SeatReward[] {
  if (!copy || (runId !== undefined && copy.runId !== runId)) return [];
  return parsedOf(copy).seats.get(seatNumber) ?? [];
}
