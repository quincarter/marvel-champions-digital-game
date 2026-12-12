/**
 * "You have a seat in room ABC123" (#886, docs/seat-moves.md): the one synced value that lets a player's other devices
 * offer Continue here. Written by the device that holds the seat, with sync on and on the official room server only. It
 * names the room and nothing else: whether the seat is still theirs is the room's to say.
 *
 * It is never deleted, only replaced by one that names no room, so two devices' writes always merge by their time.
 */
import { ROOM_IDLE_MS } from "@mc/sync-worker/room-protocol";
import { ROOM_CODE_PATTERN } from "./room-socket.js";

export const SEAT_BEACON_KEY = "mc-online-seat";
/** A seat still held writes it again this often, so a long game's does not run out. */
export const SEAT_BEACON_EVERY_MS = 60 * 60 * 1000;

export interface SeatBeacon {
  /** The room's code, or null: the player's last seat is gone. */
  readonly code: string | null;
  readonly at: number;
}

export function parseSeatBeacon(raw: unknown): SeatBeacon | null {
  if (typeof raw !== "string") return null;
  try {
    const value = JSON.parse(raw) as { code?: unknown; at?: unknown } | null;
    if (typeof value?.at !== "number" || !Number.isFinite(value.at)) return null;
    if (value.code === null) return { code: null, at: value.at };
    return typeof value.code === "string" && ROOM_CODE_PATTERN.test(value.code)
      ? { code: value.code, at: value.at }
      : null;
  } catch {
    return null;
  }
}

/** The room to offer, or null: none, or so old that the room itself is gone. */
export function seatBeaconRoom(raw: unknown, now: number): string | null {
  const beacon = parseSeatBeacon(raw);
  return beacon && now - beacon.at < ROOM_IDLE_MS ? beacon.code : null;
}

/** Sync's merger: the later one wins; a tie keeps the one that names a room, then the larger text, on every device alike. */
export function mergeSeatBeacons(a: unknown, b: unknown): string {
  const left = parseSeatBeacon(a);
  const right = parseSeatBeacon(b);
  if (!left || !right) return (left ? a : right ? b : JSON.stringify({ code: null, at: 0 })) as string;
  if (left.at !== right.at) return (left.at > right.at ? a : b) as string;
  if ((left.code === null) !== (right.code === null)) return (left.code === null ? b : a) as string;
  return ((a as string) >= (b as string) ? a : b) as string;
}

/** What the room says of this device's seats, as the beacon needs it. */
export interface SeatBeaconFacts {
  readonly code: string | null;
  /** This device holds a seat in the room now. */
  readonly held: boolean;
  /** It has only just got it. */
  readonly gained: boolean;
  /** Nobody holds a seat this device had: it was given up or taken back. */
  readonly gone: boolean;
  /** The room is over. */
  readonly over: boolean;
}

/** The value to write, or null to leave what is stored. */
export function nextSeatBeacon(raw: unknown, facts: SeatBeaconFacts, now: number): string | null {
  if (!facts.code) return null;
  const stored = parseSeatBeacon(raw);
  const names = stored?.code === facts.code;
  // Later than what it replaces even where the other device's clock runs ahead, or the merge would undo it.
  const write = (code: string | null): string =>
    JSON.stringify({ code, at: stored ? Math.max(now, stored.at + 1) : now } satisfies SeatBeacon);
  if (facts.over || (facts.gone && !facts.held)) return names ? write(null) : null;
  if (!facts.held) return null;
  if (names) return now - stored.at < SEAT_BEACON_EVERY_MS ? null : write(facts.code);
  // Seats in two rooms at once: the one taken last is offered. Each room writing over the other's would never end, so the
  // other's is replaced only on taking a seat, or once nobody keeps it up.
  const kept = stored !== null && stored.code !== null && now - stored.at < 2 * SEAT_BEACON_EVERY_MS;
  return facts.gained || !kept ? write(facts.code) : null;
}
