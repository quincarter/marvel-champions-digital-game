/**
 * Room records belong to the server they were made on (issue #1395). A host token is a bearer secret, so a record made
 * on one room server must never be resumed on another: after the player switches server, the saved lobby or stream
 * record of the old one is invisible, not sent and not joined as a fallback. Each server's records live under their own
 * keys (`scopedKey`), so saving on another server never replaces the original and switching back restores it; the
 * official server keeps the legacy keys, so records from before the setting still work.
 *
 * A record also stores its server as `server`; a record without one belongs to the official server, so the official
 * server is never stamped.
 */
import type { EpicLogRecord, EpicLogStore } from "./epic-coordinator.js";
import type { LiveRoomRecord, LiveRoomStore } from "./live-room-store.js";
import type { SeatTokenRecord, SeatTokens, SeatTokenStore } from "./room-seat-store.js";

/** A stored record with the server it was made on; absent means the official server. */
export type ServerStamped = { readonly server?: string };

/**
 * A room record also says when its room was not on the server in use, and which one that was (`away`): the player joined it
 * from the other server's rows on Live now, or by its link (#1456), and became its host. Only such a record is looked for
 * away from the server in use, and only while that is still the same one.
 */
type RoomRecordMarks = ServerStamped & { readonly away?: string };

const lastHosted = (record: LiveRoomRecord): number => Math.max(record.createdAt, record.lastActiveAt ?? 0);

/** Whether something made on `recordServer` (absent: official) belongs to the current server `current`. */
export function onCurrentServer(
  recordServer: string | undefined,
  current: string | null,
  official: string | null,
): boolean {
  return (recordServer ?? official) === current;
}

/** `server` to store for work made on `current`: nothing for the official server, the base URL otherwise. */
export function serverStampFor(current: string | null, official: string | null): ServerStamped {
  return current !== null && current !== official ? { server: current } : {};
}

/** The storage key of `key` on server `server`: unchanged on the official server (legacy keys), prefixed otherwise. */
export function scopedKey(key: string, server: string | null, official: string | null): string {
  return server === null || server === official ? key : `${server}|${key}`;
}

/**
 * The room store of one server: its keys are namespaced (`scopedKey`) and its records stamped. The server is read when
 * a call starts, never after an await; `at(server)` pins it for work that outlives a server change.
 */
export class ServerScopedRoomStore implements LiveRoomStore {
  readonly #inner: LiveRoomStore;
  readonly #current: () => string | null;
  readonly #official: string | null;
  /** The server in use, whichever one this store is pinned to. */
  readonly #inUse: () => string | null;

  constructor(
    inner: LiveRoomStore,
    current: () => string | null,
    official: string | null,
    inUse: () => string | null = current,
  ) {
    this.#inner = inner;
    this.#current = current;
    this.#official = official;
    this.#inUse = inUse;
  }

  /** This store pinned to `server`. */
  at(server: string | null): ServerScopedRoomStore {
    return new ServerScopedRoomStore(this.#inner, () => server, this.#official, this.#inUse);
  }

  /**
   * A game's record and the server it is on, for a game that comes with no room of its own (Continue): the server in use,
   * or the official one when the game's room was there while this same self-hosted server was in use. With a room on
   * both, the one its host was in last. A record from
   * before a change of server is not such a room and stays hidden. `server`: the one in use when the game opened, for a retry.
   */
  async find(
    gameKey: string,
    server: string | null = this.#inUse(),
  ): Promise<{ readonly server: string | null; readonly record: LiveRoomRecord | null }> {
    const record = await this.at(server).load(gameKey);
    if (server === this.#official) return { server, record };
    const other = await this.at(this.#official).load(gameKey);
    const isAway = other !== null && (other as LiveRoomRecord & RoomRecordMarks).away === server;
    return isAway && (!record || lastHosted(other) > lastHosted(record))
      ? { server: this.#official, record: other }
      : { server, record };
  }

  async load(gameKey: string): Promise<LiveRoomRecord | null> {
    const server = this.#current();
    const record = await this.#inner.load(scopedKey(gameKey, server, this.#official));
    if (!record || !onCurrentServer((record as LiveRoomRecord & ServerStamped).server, server, this.#official)) {
      return null;
    }
    return { ...record, gameKey };
  }

  async save(record: LiveRoomRecord): Promise<void> {
    const server = this.#current();
    const inUse = this.#inUse();
    const { server: _old, away: _away, ...rest } = record as LiveRoomRecord & RoomRecordMarks;
    await this.#inner.save({
      ...rest,
      gameKey: scopedKey(record.gameKey, server, this.#official),
      ...serverStampFor(server, this.#official),
      ...(inUse === null || server === inUse ? {} : { away: inUse }),
    } as LiveRoomRecord);
  }

  async clear(gameKey: string): Promise<void> {
    await this.#inner.clear(scopedKey(gameKey, this.#current(), this.#official));
  }
}

/**
 * The seat-token store of one server: seat and table tokens are bearer secrets for one room on one server, so a room id
 * another server answers with never finds the tokens kept for the same id elsewhere. A legacy entry (plain room id) is
 * the official server's.
 */
export class ServerScopedSeatStore implements SeatTokenStore {
  readonly #inner: SeatTokenStore;
  readonly #server: string | null;
  readonly #official: string | null;

  constructor(inner: SeatTokenStore, server: string | null, official: string | null) {
    this.#inner = inner;
    this.#server = server;
    this.#official = official;
  }

  async load(roomId: string): Promise<SeatTokenRecord | null> {
    const record = await this.#inner.load(scopedKey(roomId, this.#server, this.#official));
    return record ? { ...record, roomId } : null;
  }

  async save(record: SeatTokenRecord, had?: SeatTokens): Promise<void> {
    await this.#inner.save({ ...record, roomId: scopedKey(record.roomId, this.#server, this.#official) }, had);
  }

  async keep(roomId: string, key: string, token: string, now: number): Promise<string> {
    return this.#inner.keep(scopedKey(roomId, this.#server, this.#official), key, token, now);
  }

  async clear(roomId: string): Promise<void> {
    await this.#inner.clear(scopedKey(roomId, this.#server, this.#official));
  }

  async sweep(now: number): Promise<void> {
    await this.#inner.sweep?.(now);
  }
}

/**
 * An Epic room's coordinator log on one server (#1395): keyed like the seat tokens, so the same room id on two servers
 * never restores, replaces or clears the other's. The official server keeps the legacy keys.
 */
export class ServerScopedEpicStore implements EpicLogStore {
  readonly #inner: EpicLogStore;
  readonly #server: string | null;
  readonly #official: string | null;

  constructor(inner: EpicLogStore, server: string | null, official: string | null) {
    this.#inner = inner;
    this.#server = server;
    this.#official = official;
  }

  async load(roomId: string): Promise<EpicLogRecord | null> {
    const record = await this.#inner.load(scopedKey(roomId, this.#server, this.#official));
    return record ? { ...record, roomId } : null;
  }

  async save(record: EpicLogRecord): Promise<void> {
    await this.#inner.save({ ...record, roomId: scopedKey(record.roomId, this.#server, this.#official) });
  }

  async clear(roomId: string): Promise<void> {
    await this.#inner.clear(scopedKey(roomId, this.#server, this.#official));
  }
}
