/**
 * The main thread's part of moving a seat between a player's own devices by their sync identity (#886, docs/seat-moves.md):
 * giving the room worker the seat master before it enters a room, and the synced "you have a seat in room ABC123" the
 * player's other devices read (`live/seat-beacon.ts`). Without a sync identity nothing here does anything, and the key
 * code itself loads only when a room is entered with one.
 */
import { nextSeatBeacon, parseSeatBeacon, SEAT_BEACON_KEY, seatBeaconRoom } from "../live/seat-beacon.js";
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

/** What the seat master is made from (`sync/seat-master.ts`): the recovery code, else the account's data key. */
function identityNow(): string | null {
  const code = read(IDENTITY_KEYS[0]);
  if (code !== null) return code;
  try {
    const session = JSON.parse(read(IDENTITY_KEYS[1]) ?? "null") as { dataKey?: unknown } | null;
    return typeof session?.dataKey === "string" ? session.dataKey : null;
  } catch {
    return null;
  }
}

/**
 * The identity the room worker's seat master was last made from: the one the room knows this device by. The player can
 * link, sign in or sign out while the room stays open (in another tab too), and the room hears nothing of that.
 */
let roomIdentity: string | null = null;

/**
 * The seat master to give the room worker: null at once without an identity, else a promise (the key code loads here).
 * It never rejects: a device that cannot make one still joins, and can move its seat with a claim code.
 */
export function seatMaster(): null | Promise<Uint8Array | null> {
  const from = storage();
  if (!from || !hasSyncIdentity()) {
    roomIdentity = null;
    return null;
  }
  const identity = identityNow();
  return (
    import("../sync/seat-master.js")
      // (It reads the link at once, so the one compared here is the one it is made from.)
      .then(({ readSeatMaster }) => (identity === identityNow() ? readSeatMaster(from) : null))
      .catch(() => null)
      .then((master) => {
        // The link changed while it was read: a seat must not be tied to the one that is gone, so it is made again.
        if (identity !== identityNow()) return seatMaster();
        roomIdentity = master ? identity : null;
        return master;
      })
  );
}

/** The official room this player has a seat in, as one of their devices last said, or null. */
export function seatElsewhereRoom(now = Date.now()): string | null {
  return hasSyncIdentity() ? seatBeaconRoom(read(SEAT_BEACON_KEY), now) : null;
}

/** Follows the room: says where the player's seat is while this device holds one, and that it is gone once it is. */
export class SeatBeaconWriter {
  #held: { readonly roomId: string; readonly seats: readonly string[] } | null = null;
  #holding = false;
  /** The offer of the seat held here, whoever wrote it (this page, one before a reload, the player's other device). */
  #offer: string | null = null;

  onState(state: RoomState, now = Date.now()): void {
    if (!state.roomId || !state.code || state.server !== syncServiceUrl()) return;
    const identity = identityNow();
    if (identity === null || identity !== roomIdentity) return this.#takeBack();
    // A room just (re)entered has no seats to read until its lobby comes: no seat there yet is not a seat given up,
    // and one held before a reconnect is not newly taken when it shows again.
    const here = state.connection === "connected" && state.settings !== null && state.seatMove.settling.length === 0;
    // A seat the room does not know by this identity is not one the player's other devices could claim.
    const held = here && state.mySeats.length > 0 && state.seatMove.byKey;
    const gained = held && !(this.#holding && this.#held?.roomId === state.roomId);
    if (here) this.#holding = held;
    if (held) this.#held = { roomId: state.roomId, seats: state.mySeats };
    const had = this.#held?.roomId === state.roomId ? this.#held.seats : [];
    // A seat another device of mine took is still mine; only one that nobody holds any more is gone.
    const gone =
      here &&
      state.mySeats.length === 0 &&
      had.length > 0 &&
      state.seatMove.moved === null &&
      state.seatMove.elsewhere === null &&
      had.every((id) => (state.seats.find((seat) => seat.id === id)?.holder ?? null) === null);
    const over = state.connection === "ended" && roomIsOver(state.problem);
    this.#write({ code: state.code, held, gained, gone, over }, now);
    if (gone) this.#held = null;
    const stored = read(SEAT_BEACON_KEY);
    if (held && parseSeatBeacon(stored)?.code === state.code) this.#offer = stored;
  }

  /** The room answered that no device of the player holds a seat there, or it is over: the offer stops everywhere. */
  forget(code: string, now = Date.now()): void {
    this.#write({ code, held: false, gained: false, gone: true, over: true }, now);
  }

  /** The seat is another identity's than the one synced now: an offer of it would reach devices that cannot claim it. */
  #takeBack(): void {
    const stored = read(SEAT_BEACON_KEY);
    const code = stored !== null && stored === this.#offer ? parseSeatBeacon(stored)?.code : null;
    this.#offer = null;
    this.#holding = false;
    // No later than it must be: it replaces this offer, and never a newer one the next identity's devices have made.
    if (code) this.forget(code, 0);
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
