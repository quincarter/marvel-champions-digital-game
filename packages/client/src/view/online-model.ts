/**
 * The Play online screen's "Live now" rows (issue #880), as plain data (`scenes/online/online-page-model.ts` words them).
 *
 * The rows are this device's recently used rooms, then the public rooms whose hosts opted in to "Live now"
 * (`GET /rooms/live`, fetched by `platform/live-rooms.ts`), without the ones already among the recent rooms. When the
 * list cannot be fetched (offline, service down) there are only the recent rooms.
 */
import type { LiveRoomEntry } from "@mc/sync-worker/room-protocol";

/** A room server "Live now" can list: the official one, or the self-hosted one in use (#1456). */
export type LiveServer = "official" | "custom";

/** A public room, saying which server it is on when both are listed. */
export type LiveListEntry = LiveRoomEntry & { readonly server?: LiveServer };

/** One listed server's round trip in milliseconds; `server` when both are listed. */
export interface LivePing {
  readonly server: LiveServer | undefined;
  readonly ms: number;
}

/** A room this device used, as remembered. */
export interface RecentRoom {
  readonly code: string;
  readonly role: "host" | "guest";
  /** Epoch milliseconds of the last time it was opened. */
  readonly at: number;
}

/** A remembered room, saying which server it was on when both are listed. */
export type RecentListEntry = RecentRoom & { readonly server?: LiveServer };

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
  /** The name an admin of a self-hosted server gave the room (#1454), or null. */
  readonly name: string | null;
  /** Joining asks for a password (#1454). */
  readonly locked: boolean;
  readonly seatsTotal: number | null;
  readonly started: boolean;
  /** Which server the room is on, when both are listed; undefined when there is only the one in use. */
  readonly server: LiveServer | undefined;
  /** The listing's account id for its host (#1598), when the server asks for one to list; null otherwise. */
  readonly hostId: string | null;
  /** The difficulty, mode and language the listing says (#1598); null where it says none. */
  readonly difficulty: LiveRoomEntry["difficulty"] | null;
  readonly roomKind: LiveRoomEntry["kind"] | "campaign" | null;
  readonly lang: string | null;
  /** Shown only because "Show hidden" is on (#1598). */
  readonly hidden: boolean;
}

/** A public room asks to Join while its game has not started and a seat is free, else to Watch. */
export const liveActionFor = (entry: Pick<LiveRoomEntry, "started" | "seatsTaken" | "seatsTotal">): "join" | "watch" =>
  !entry.started && entry.seatsTaken < entry.seatsTotal ? "join" : "watch";

/**
 * The key of a row's button, focus stop and action: the room's code plus the action kind, never its position in the
 * list. A refresh that inserts or drops a room ahead of a held press must not hand the release to another room's button.
 * With both servers listed the server is in it too: the same code can be a room on each.
 */
export const liveRowKey = (row: Pick<LiveRow, "target" | "action" | "server">): string =>
  `live:${row.target}:${row.action}${row.server ? `:${row.server}` : ""}`;

const placeOf = (room: { readonly code: string; readonly server?: LiveServer }): string =>
  `${room.server ?? ""}:${room.code}`;

/**
 * The rows: the recent rooms, then the public ones not among them. `hidden` says which public rooms are listed only
 * because "Show hidden" is on (#1598); the caller has already filtered the rest out.
 */
export function liveRowsOf(
  recent: readonly RecentListEntry[],
  live: readonly LiveListEntry[] = [],
  hidden: (entry: LiveListEntry) => boolean = () => false,
): LiveRow[] {
  const mine = recent.map((room): LiveRow => ({
    id: placeOf(room),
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
    name: null,
    locked: false,
    seatsTotal: null,
    started: false,
    server: room.server,
    hostId: null,
    difficulty: null,
    roomKind: null,
    lang: null,
    hidden: false,
  }));
  const known = new Set(recent.map(placeOf));
  const seen = new Set<string>();
  const others: LiveRow[] = [];
  for (const entry of live) {
    if (known.has(placeOf(entry)) || seen.has(placeOf(entry))) continue;
    seen.add(placeOf(entry));
    others.push({
      id: `live:${placeOf(entry)}`,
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
      name: entry.name ?? null,
      locked: entry.locked === true,
      seatsTotal: entry.seatsTotal,
      started: entry.started,
      server: entry.server,
      hostId: entry.hostId ?? null,
      difficulty: entry.difficulty ?? null,
      roomKind: entry.kind ?? (entry.campaign ? "campaign" : null),
      lang: entry.lang ?? null,
      hidden: hidden(entry),
    });
  }
  return [...mine, ...others];
}
