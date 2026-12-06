import type { GameEvent } from "./events.js";

/**
 * The log without the `cardPlayed` of each play that was abandoned (issue #1235). The engine logs `cardPlayed` when a
 * play is committed, ahead of the cost events that follow it (a cost reduction's cost, the card's own additional
 * cost, `resourcesSpent`), and readers attribute those to the play that came before them. A cost an interrupt then
 * leaves unpaid abandons the play (`resolve/play-card.ts abandonUnpaidPlay`), logged as `playCostNotPaid` for the
 * same card, often in a later command: that card was not played (RRG 1.8 "Initiating Abilities", p. 24: it is played
 * at step 7, after the costs at step 5; FFG ruling October 12, 2026 - Ruling 5). The `cardPlayed` stays in the log as
 * the record of what was attempted, and a reader that counts plays (stats, debriefs) reads the log through this, or
 * takes its count back when it meets `playCostNotPaid`.
 *
 * Each `playCostNotPaid` drops the latest earlier `cardPlayed` of its card not already dropped. A `playCostNotPaid`
 * whose `cardPlayed` is not in `events` (an earlier command's) drops nothing here; an incremental reader handles that.
 */
export function withoutAbandonedPlays(events: readonly GameEvent[]): GameEvent[] {
  const dropped = new Set<number>();
  events.forEach((event, at) => {
    if (event.type !== "playCostNotPaid") return;
    for (let i = at - 1; i >= 0; i--) {
      const earlier = events[i];
      if (earlier?.type !== "cardPlayed" || earlier.instanceId !== event.instanceId || dropped.has(i)) continue;
      dropped.add(i);
      return;
    }
  });
  return dropped.size === 0 ? [...events] : events.filter((_, at) => !dropped.has(at));
}
