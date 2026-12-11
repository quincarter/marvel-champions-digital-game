/**
 * The Epic organizer's slot (`@organizer`), the pure part (#884, docs/host-migration.md 2.11 and owner answer 3A).
 *
 * The organizer's pod coordinator log lives only on its device (the room never stores a pod event), so the slot moves
 * only by a planned hand-off: the organizer names a seated device, freezes pod traffic, sends that device its coordinator
 * record as `pod:log-handoff` parts, and the device claims once it holds them all. An unplanned loss opens no offer and no
 * claim: the pod pauses (`host-state` says `vacant` with no `claimsIn`), the tables keep their own games, and the pod
 * resumes when the organizer comes back with its token. Nothing here reads a clock, storage or a socket.
 */

import { hostStateView, openOffer, type HostSlot, type SeatFacts } from "./game-room-hosting.js";
import { MAX_LOG_HANDOFF_PARTS, ORGANIZER_SLOT } from "./room-protocol.js";

/**
 * Whether a seat's holder could become the organizer now: connected, not a watcher, not left. Unlike a table slot, a table
 * host may take the organizer role too (its table then becomes the organizer's own table).
 */
export const organizerEligible = (seat: SeatFacts): boolean =>
  seat.connected && seat.watchOnly !== true && seat.left !== true;

/**
 * `host-state` for the organizer slot. A planned offer shows as `handing-over` (or `offered` for another's). With no offer,
 * a pod whose game is live and whose organizer is not connected is `vacant` with no `claimsIn` and no successors: the pod
 * is paused and nobody may take the role. Derived from the connection, so it costs no write.
 */
export function organizerStateView(
  row: HostSlot | undefined,
  live: { now: number; hostConnected: boolean; podLive: boolean },
): ReturnType<typeof hostStateView> {
  // Never pass `live` on: its vacancy fields (`claimsIn`, `successorsPending`) describe a table's grace, which this slot has none of.
  const open = openOffer(row, live.now) !== undefined;
  // An offer past its deadline is as good as none (the alarm clears it).
  const eff = row?.offer !== undefined && !open ? (({ offer: _o, ...r }) => r)(row) : row;
  const base = hostStateView(ORGANIZER_SLOT, eff);
  if (open) return base;
  const rest = base;
  return !live.hostConnected && live.podLive ? { ...rest, state: "vacant" } : { ...rest, state: "present" };
}

/**
 * The parts of a planned hand-off's record the room has relayed (memory only: a wake loses it and the hand-off ends with its
 * offer, which is what an unfinished transfer should do). The claim is judged complete only when every part of the offer's
 * generation was relayed, so a claimant that was not sent the record cannot take the slot.
 */
export class LogHandoffTally {
  #gen = -1;
  #snap = "";
  #parts = 0;
  readonly #seen = new Set<number>();

  /**
   * Notes a relayed part. A part of another snapshot (the organizer reloaded and cut the record again) starts the count
   * over. False when it contradicts what was relayed before for this snapshot (a different total).
   */
  note(gen: number, part: number, parts: number, snap: string): boolean {
    if (parts < 1 || parts > MAX_LOG_HANDOFF_PARTS || part < 0 || part >= parts) return false;
    if (gen !== this.#gen || snap !== this.#snap) {
      this.#gen = gen;
      this.#snap = snap;
      this.#parts = parts;
      this.#seen.clear();
    } else if (parts !== this.#parts) return false;
    this.#seen.add(part);
    return true;
  }

  /** Every part of generation `gen` has been relayed. */
  complete(gen: number): boolean {
    return gen === this.#gen && this.#parts > 0 && this.#seen.size === this.#parts;
  }

  clear(): void {
    this.#gen = -1;
    this.#snap = "";
    this.#parts = 0;
    this.#seen.clear();
  }
}
