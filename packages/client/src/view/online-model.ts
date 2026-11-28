/**
 * The Play online screen's "Live now" rows (issue #880), as plain data (`scenes/online/online-page-model.ts` words them).
 *
 * The rows are this device's recently used rooms, then the public rooms whose hosts opted in to "Live now"
 * (`GET /rooms/live`, fetched by `platform/live-rooms.ts`), without the ones already among the recent rooms. When the
 * list cannot be fetched (offline, service down) there are only the recent rooms.
 */
import type { LiveRoomEntry } from "@mc/sync-worker/room-protocol";

/** A room this device used, as remembered. */
export interface RecentRoom {
  readonly code: string;
  readonly role: "host" | "guest";
  /** Epoch milliseconds of the last time it was opened. */
  readonly at: number;
}

/** One row of the "Live now" panel. */
export interface LiveRow {
  readonly id: string;
  /** The row's title: the room code today, a hero or scenario name from a directory. */
  readonly title: string;
  /** Which kind of row it is; the scene words it. */
  readonly kind: "hosted" | "joined" | "live";
  /** A hero identity card id for the row's picture; null draws a plain badge. */
  readonly art: string | null;
  readonly scenario: string | null;
  readonly players: number | null;
  /** When it was last used (a recent room), or null for a directory row. */
  readonly at: number | null;
  /** What the row's button does with `target`. */
  readonly action: "rejoin" | "join" | "watch";
  readonly target: string;
  /** A public room: the host's name, how it is played, its seats and whether the game has started. Null otherwise. */
  readonly host: string | null;
  readonly mode: "strict" | "host" | null;
  readonly seatsTotal: number | null;
  readonly started: boolean;
}

/** A public room asks to Join while its game has not started and a seat is free, else to Watch. */
export const liveActionFor = (entry: Pick<LiveRoomEntry, "started" | "seatsTaken" | "seatsTotal">): "join" | "watch" =>
  !entry.started && entry.seatsTaken < entry.seatsTotal ? "join" : "watch";

/**
 * The key of a row's button, focus stop and action: the room's code plus the action kind, never its position in the
 * list. A refresh that inserts or drops a room ahead of a held press must not hand the release to another room's button.
 */
export const liveRowKey = (row: Pick<LiveRow, "target" | "action">): string => `live:${row.target}:${row.action}`;

export function liveRowsOf(recent: readonly RecentRoom[], live: readonly LiveRoomEntry[] = []): LiveRow[] {
  const mine = recent.map((room): LiveRow => ({
    id: room.code,
    title: room.code,
    kind: room.role === "host" ? "hosted" : "joined",
    art: null,
    scenario: null,
    players: null,
    at: room.at,
    action: "rejoin",
    target: room.code,
    host: null,
    mode: null,
    seatsTotal: null,
    started: false,
  }));
  const known = new Set(recent.map((room) => room.code));
  const seen = new Set<string>();
  const others: LiveRow[] = [];
  for (const entry of live) {
    if (known.has(entry.code) || seen.has(entry.code)) continue;
    seen.add(entry.code);
    others.push({
      id: `live:${entry.code}`,
      title: entry.code,
      kind: "live",
      art: null,
      scenario: entry.scenario ?? null,
      players: entry.seatsTaken,
      at: null,
      action: liveActionFor(entry),
      target: entry.code,
      host: entry.host,
      mode: entry.mode,
      seatsTotal: entry.seatsTotal,
      started: entry.started,
    });
  }
  return [...mine, ...others];
}
