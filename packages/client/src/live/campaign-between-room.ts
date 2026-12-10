/**
 * Joins the host's between-scenarios driver (`campaign-between-host.ts`) to a room (docs/online-campaigns.md section 5.6
 * task 4). Plain logic with every effect injected: `platform/campaign-between-room.ts` supplies the real room, service and
 * clock. It turns the room's roster into the seat holders the driver reads, tells the driver when that roster changed, and
 * keeps the running driver reachable for the host's screen (propose, lock, answer for an away seat).
 */
import type { BetweenHostStarter } from "../campaign/between-session.js";
import type { BetweenHost, BetweenHostDeps } from "./campaign-between-host.js";
import type { BetweenSeatHolder } from "./campaign-between.js";

/** The slice of the room's state the roster is read from (`RoomState`). */
export interface RoomRosterView {
  readonly me: { readonly id: string } | null;
  readonly role: string;
  /** The room's connection (`RoomState.connection`); when it returns to `connected` the driver republishes. */
  readonly connection?: string;
  readonly participants: readonly { readonly id: string; readonly role: "host" | "watcher" }[];
  readonly seats: readonly {
    readonly id: string;
    readonly holder: string | null;
    readonly holderName: string | null;
    readonly away: boolean;
  }[];
}

/** `h<n>` is the room seat of campaign seat `n` (`campaignSeatId`); anything else is not a campaign seat. */
export function campaignSeatNumberOf(seatId: string): number | null {
  const match = /^h(\d+)$/.exec(seatId);
  return match ? Number(match[1]) : null;
}

/**
 * The campaign seat that holds the first-player token in the finished game: the engine player `p<n>` is the n-th entry of the
 * record's seats (`campaignSeatsOf`), so its seat number is that entry's, even when seat numbers have gaps. Null when the
 * game is not on the table or the id is not a seat's: the host then answers a first-player question itself.
 */
export function firstPlayerSeatOf(
  seats: readonly { readonly seatNumber: number }[] | undefined,
  firstPlayerId: string | null | undefined,
): number | null {
  const match = /^p(\d+)$/.exec(firstPlayerId ?? "");
  return match ? (seats?.[Number(match[1]) - 1]?.seatNumber ?? null) : null;
}

/** The roster as the driver reads it: who holds each campaign seat, and the room's host. */
export function betweenRosterOf(room: RoomRosterView): {
  readonly hostId: string | null;
  readonly seats: readonly BetweenSeatHolder[];
} {
  const hostId =
    room.role === "host" ? (room.me?.id ?? null) : (room.participants.find((p) => p.role === "host")?.id ?? null);
  const seats: BetweenSeatHolder[] = [];
  for (const seat of room.seats) {
    const seatNumber = campaignSeatNumberOf(seat.id);
    if (seatNumber === null) continue;
    seats.push({ seatNumber, holder: seat.holder, holderName: seat.holderName, away: seat.away });
  }
  return { hostId, seats };
}

/** A string that changes exactly when the roster the driver reads does (holders, names, away flags, the host). */
export const betweenRosterKey = (roster: ReturnType<typeof betweenRosterOf>): string =>
  JSON.stringify([roster.hostId, roster.seats.map((s) => [s.seatNumber, s.holder, s.holderName ?? null, s.away])]);

export interface BetweenRoomWiring {
  /** Registered with `setBetweenHostStarter` while this device hosts a room bound to a run. */
  readonly starter: BetweenHostStarter;
  /** The driver running now (the Aftermath's visit is open), or null: the host's screen reaches propose, lock and submitAsHost here. */
  current(): BetweenHost | null;
  /** The room no longer plays the run (unbound, or this device is not the host): stops the running driver. */
  release(): void;
  /** The room's state changed: tells the running driver when the roster it reads has. */
  roomChanged(room: RoomRosterView): void;
}

/** `start` is `startBetweenHost`; `deps` is everything but the session and the roster, which the wiring supplies. */
export function createBetweenRoomWiring(input: {
  readonly start: (deps: BetweenHostDeps) => BetweenHost;
  readonly room: () => RoomRosterView;
  readonly deps: Omit<BetweenHostDeps, "session" | "holders">;
}): BetweenRoomWiring {
  let active: BetweenHost | null = null;
  let rosterKey = betweenRosterKey(betweenRosterOf(input.room()));
  let connected = input.room().connection === "connected";
  return {
    starter: (session) => {
      rosterKey = betweenRosterKey(betweenRosterOf(input.room()));
      const host = input.start({ ...input.deps, session, holders: () => betweenRosterOf(input.room()) });
      active = host;
      return () => {
        host.stop();
        if (active === host) active = null;
      };
    },
    current: () => active,
    release() {
      const host = active;
      active = null;
      host?.stop();
    },
    roomChanged(room) {
      // The room lost a publish while its socket was down: the room keeps the latest it was given, so say it again.
      const now = room.connection === "connected";
      const back = now && !connected;
      connected = now;
      if (back) active?.republish();
      const key = betweenRosterKey(betweenRosterOf(room));
      if (key === rosterKey) return;
      rosterKey = key;
      active?.holdersChanged();
    },
  };
}
