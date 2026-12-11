/**
 * A campaign room's new host whose own run could not be promoted hands the table on (#1445, docs/host-migration.md 2.14).
 * Pure: the room's state in, what to do out, with the bookkeeping kept here so it is tested without the room.
 * `platform/campaign-room.ts` posts the existing `room-host-handoff` command and `scenes/room-host-feed.ts` shows the note.
 *
 * The room clears a slot's `tried` list when a hand-over commits, so a device cannot read from it which seats already
 * failed; it keeps its own list per room and run instead (the seats it offered the table to, whose offer was refused or
 * lapsed, or that handed it back). A device that hears nothing about other devices' tries can still not loop for ever: it
 * offers each seat at most once per room and run, starting after its own place in the order and going round, so a table
 * that has been offered to everyone ends with the last device staying host and saying so.
 */
import type { RoomState } from "../live/room-state.js";
import { HOST_SLOT, hostCandidates, roomCoHostOrder } from "./host-handover-model.js";

/** What a failed promotion does next. */
export type HandBackPlan =
  /** Offer the table to the holder of `to` (the room's planned hand-over). */
  | { readonly kind: "handoff"; readonly slot: string; readonly to: string }
  /** Nobody left to offer it to: the device stays host and says so. */
  | { readonly kind: "stay" }
  /** Not this device's to hand back (not the connected host of that generation). */
  | { readonly kind: "skip" };

/** How long a sent offer may go unseen (no `handing-over` state for it) before it counts as refused, ms. */
export const HANDBACK_UNSEEN_MS = 6000;

/** The generation of the table slot this device hosts now: the slot's, while its `hostSeat` is one of this device's seats. */
export function ownGenOf(room: RoomState): number | null {
  const slot = room.hostSlots[HOST_SLOT];
  if (!slot || slot.hostSeat === undefined) return null;
  return room.seats.some((seat) => seat.id === slot.hostSeat && seat.mine) ? slot.gen : null;
}

/** Seats in the order the table goes round: the room's successor order, then every other seat as listed. */
function ringOf(room: RoomState): readonly string[] {
  const ring = [...roomCoHostOrder(room)];
  for (const seat of room.seats) if (!ring.includes(seat.id)) ring.push(seat.id);
  return ring;
}

/**
 * The next seat to offer the table to, `tried` skipped: the first present candidate after this device's own place in the ring,
 * going round. Null when everybody left has been offered it (or is absent).
 */
export function nextSeatOf(room: RoomState, tried: ReadonlySet<string>): string | null {
  const ring = ringOf(room);
  const here = new Set(hostCandidates(room).map((each) => each.seat));
  const hosting = room.hostSlots[HOST_SLOT]?.hostSeat;
  const own =
    hosting !== undefined && ring.includes(hosting)
      ? ring.indexOf(hosting)
      : ring.findIndex((id) => room.seats.some((s) => s.id === id && s.mine));
  for (let step = 1; step <= ring.length; step++) {
    const seat = ring[(own + step + ring.length) % ring.length]!;
    if (here.has(seat) && !tried.has(seat)) return seat;
  }
  return null;
}

/** `at`: when the offer was first looked at in a connected room state (null until then), where its unseen window starts. */
type Pending = { readonly gen: number; readonly seat: string; at: number | null; seen: boolean };

export interface HandBack {
  /**
   * A promotion of this device's run ended in a refusal that will not clear. Acts at most once per room, run and generation
   * (a device handed the table again at a new generation tries once more, to seats it has not tried).
   */
  refused(room: RoomState, runId: string, now: number): HandBackPlan;
  /**
   * Called with every room state while an offer from this device is out. When it ended without a new host (declined, lapsed,
   * refused by the room, no show), the seat is marked tried and the next one is offered; null while nothing changed.
   */
  observe(room: RoomState, now: number): HandBackPlan | null;
  /** Whether an offer from this device is still out (the caller keeps looking while it is). */
  waiting(): boolean;
  /** The room ended or changed: forgets everything. */
  reset(): void;
}

export function createHandBack(): HandBack {
  let key: string | null = null;
  let tried = new Set<string>();
  let reported: string | null = null;
  let pending: Pending | null = null;

  const next = (room: RoomState, gen: number): HandBackPlan => {
    const to = nextSeatOf(room, tried);
    if (to === null) {
      pending = null;
      return { kind: "stay" };
    }
    tried.add(to);
    pending = { gen, seat: to, at: null, seen: false };
    return { kind: "handoff", slot: HOST_SLOT, to };
  };
  const live = (room: RoomState): boolean => room.role === "host" && room.connection === "connected" && !room.epic;

  return {
    refused(room, runId) {
      const gen = ownGenOf(room);
      if (gen === null || !live(room)) return { kind: "skip" };
      const room_ = `${room.roomId}|${runId}`;
      if (key !== room_) {
        key = room_;
        tried = new Set();
        reported = null;
        pending = null;
      }
      const done = `${room_}|${gen}`;
      if (reported === done) return { kind: "skip" };
      reported = done;
      return next(room, gen);
    },
    observe(room, now) {
      const offer = pending;
      if (!offer) return null;
      const slot = room.hostSlots[HOST_SLOT];
      // The room ended, or the table moved (another generation hosted by this device's seat, or this device is a guest while
      // connected): nothing is out any more.
      const own = ownGenOf(room);
      if (
        room.role === "none" ||
        (own !== null && own !== offer.gen) ||
        (room.connection === "connected" && room.role !== "host")
      ) {
        pending = null;
        return null;
      }
      // A dropped connection says nothing about the offer: keep waiting for the room to come back, and look at it then.
      if (!live(room) || own === null) return null;
      offer.at ??= now;
      if (slot && (slot.state === "handing-over" || slot.state === "offered")) {
        offer.seen = true;
        return null;
      }
      // Back to "present" after the offer was seen, or never seen within the window: refused, declined or lapsed.
      if (offer.seen || now - offer.at >= HANDBACK_UNSEEN_MS) return next(room, offer.gen);
      return null;
    },
    waiting: () => pending !== null,
    reset() {
      key = null;
      tried = new Set();
      reported = null;
      pending = null;
    },
  };
}

/** Whether a note about the hand-back is a lasting one: a device left as host with nobody to offer the table to. */
export type HandBackKind = "offered" | "stay";
type Listener = (kind: HandBackKind | "clear") => void;
const listeners = new Set<Listener>();

/** What the table's note says after a plan ran (the screen words it; this only carries the event). `clear`: no longer stranded. */
export function announceHandBack(kind: HandBackKind | "clear"): void {
  for (const listener of [...listeners]) listener(kind);
}

export function onHandBack(listener: Listener): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
