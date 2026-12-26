import type { CampaignHistoryEntry } from "@mc/engine";
import type { MomentHero, MomentInput } from "./moment.js";

/** Where the won game of this node sits in the run's history, and its entry; null when it was not won. */
export function winningEntryOf({ record, nodeId }: MomentInput) {
  const at = record.history.map((entry) => entry.nodeId === nodeId && entry.outcome === "won").lastIndexOf(true);
  const entry = record.history[at];
  return entry ? { at, entry } : null;
}

/**
 * The seats the won game wrote no hit points left for: the ones that took no part in its Victory steps (expert campaign,
 * MC27 p. 6, MC60 p. 9). Read from that game's own steps, not the log now: a finale may record nothing for the
 * survivors, so a hero who rejoined from 0 still reads 0 there.
 */
export function satOutSeats(entry: CampaignHistoryEntry): ReadonlySet<number> {
  return new Set(
    entry.steps.flatMap((step) =>
      step.writes.flatMap((write) =>
        write.field === "remainingHp" &&
        write.seatNumber !== null &&
        write.value.kind === "number" &&
        write.value.value === 0
          ? [write.seatNumber]
          : [],
      ),
    ),
  );
}

/** The hero a moment pictures: the first still standing after the won game, or the first of the run if none is. */
export function standingHero(heroes: readonly MomentHero[], entry: CampaignHistoryEntry): MomentHero | undefined {
  const out = satOutSeats(entry);
  return heroes.find((hero) => !out.has(hero.seatNumber)) ?? heroes[0];
}
