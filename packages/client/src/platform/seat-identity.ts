/**
 * The main thread's part of moving a seat between a player's own devices by their sync identity (#886, docs/seat-moves.md):
 * giving the room worker the seat master before it enters a room, and the synced "you have a seat in room ABC123" the
 * player's other devices read (`live/seat-beacon.ts`). Without a sync identity nothing here does anything, and the key
 * code itself loads only when a room is entered with one.
 */
import { nextSeatBeacon, SEAT_BEACON_KEY, seatBeaconRoom } from "../live/seat-beacon.js";
import type { RoomState } from "../live/room-state.js";
import { syncServiceUrl } from "../save-data/transfer-config.js";
import { notifySaveDataChanged } from "../sync/save-data-changed.js";
import { roomIsOver } from "./recent-rooms.js";

/** Where `sync/sync-credentials.ts` and `sync/account/account-session.ts` keep this device's link (their tests pin both). */
const IDENTITY_KEYS = ["mcsync.code", "mcsync.account"] as const;

const storage = (): Storage | null => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

const read = (key: string): string | null => {
  try {
    return storage()?.getItem(key) ?? null;
  } catch {
    return null;
  }
};

/** Whether this device is on a sync identity (signed in, or joined with a recovery code). Never touches the network. */
export const hasSyncIdentity = (): boolean => IDENTITY_KEYS.some((key) => read(key) !== null);

/**
 * The seat master to give the room worker: null at once without an identity, else a promise (the key code loads here).
 * It never rejects: a device that cannot make one still joins, and can move its seat with a claim code.
 */
export function seatMaster(): null | Promise<Uint8Array | null> {
  const from = storage();
  if (!from || !hasSyncIdentity()) return null;
  return import("../sync/seat-master.js").then(({ readSeatMaster }) => readSeatMaster(from)).catch(() => null);
}

/** The official room this player has a seat in, as one of their devices last said, or null. */
export function seatElsewhereRoom(now = Date.now()): string | null {
  return hasSyncIdentity() ? seatBeaconRoom(read(SEAT_BEACON_KEY), now) : null;
}

/** Follows the room: says where the player's seat is while this device holds one, and that it is gone once it is. */
export class SeatBeaconWriter {
  #held: { readonly roomId: string; readonly seats: readonly string[] } | null = null;
  #holding = false;

  onState(state: RoomState, now = Date.now()): void {
    if (!state.roomId || !state.code || state.server !== syncServiceUrl() || !hasSyncIdentity()) return;
    // A room just (re)entered has no seats to read until its lobby comes: no seat there yet is not a seat given up.
    const here = state.connection === "connected" && state.settings !== null;
    const held = here && state.mySeats.length > 0;
    const gained = held && !(this.#holding && this.#held?.roomId === state.roomId);
    if (here) this.#holding = held;
    if (held) this.#held = { roomId: state.roomId, seats: state.mySeats };
    const had = this.#held?.roomId === state.roomId ? this.#held.seats : [];
    // A seat another device of mine took is still mine; only one that nobody holds any more is gone.
    const gone =
      here &&
      !held &&
      had.length > 0 &&
      state.seatMove.moved === null &&
      state.seatMove.elsewhere === null &&
      had.every((id) => (state.seats.find((seat) => seat.id === id)?.holder ?? null) === null);
    const over = state.connection === "ended" && roomIsOver(state.problem);
    this.#write({ code: state.code, held, gained, gone, over }, now);
    if (gone) this.#held = null;
  }

  /** The room answered that no device of the player holds a seat there, or it is over: the offer stops everywhere. */
  forget(code: string, now = Date.now()): void {
    this.#write({ code, held: false, gained: false, gone: true, over: true }, now);
  }

  #write(facts: Parameters<typeof nextSeatBeacon>[1], now: number): void {
    const next = nextSeatBeacon(read(SEAT_BEACON_KEY), facts, now);
    if (next === null) return;
    try {
      storage()?.setItem(SEAT_BEACON_KEY, next);
      notifySaveDataChanged("progress");
    } catch {
      // Storage full or blocked: the other device joins with the room's code instead.
    }
  }
}
