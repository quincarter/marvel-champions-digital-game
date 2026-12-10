/**
 * Room records belong to the server they were made on (issue #1395). A host token is a bearer secret, so a record made
 * on one room server must never be resumed on another: after the player switches server, the saved lobby or stream
 * record of the old one is invisible, not sent and not joined as a fallback. The record is left in place (switching back
 * restores it) and only a save for the same key on the current server replaces it.
 *
 * A record stores its server as `server`; a record without one (made before the setting existed) belongs to the
 * official server, so the official server is never stamped and old records keep working there.
 */
import type { LiveRoomRecord, LiveRoomStore } from "./live-room-store.js";

/** A stored record with the server it was made on; absent means the official server. */
export type ServerStamped = { readonly server?: string };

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

/** The store the live-room controller uses: loads only records of the current server and stamps what it saves. */
export class ServerScopedRoomStore implements LiveRoomStore {
  readonly #inner: LiveRoomStore;
  readonly #current: () => string | null;
  readonly #official: string | null;

  constructor(inner: LiveRoomStore, current: () => string | null, official: string | null) {
    this.#inner = inner;
    this.#current = current;
    this.#official = official;
  }

  async load(gameKey: string): Promise<LiveRoomRecord | null> {
    const record = await this.#inner.load(gameKey);
    return record && this.#mine(record) ? record : null;
  }

  async save(record: LiveRoomRecord): Promise<void> {
    const { server: _old, ...rest } = record as LiveRoomRecord & ServerStamped;
    await this.#inner.save({ ...rest, ...serverStampFor(this.#current(), this.#official) } as LiveRoomRecord);
  }

  /** Clears only this server's record: another server's is not ours to drop. */
  async clear(gameKey: string): Promise<void> {
    const record = await this.#inner.load(gameKey);
    if (record && !this.#mine(record)) return;
    await this.#inner.clear(gameKey);
  }

  #mine(record: LiveRoomRecord): boolean {
    return onCurrentServer((record as LiveRoomRecord & ServerStamped).server, this.#current(), this.#official);
  }
}
