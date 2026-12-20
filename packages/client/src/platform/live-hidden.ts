/**
 * The rooms and hosts a player hid from "Live now" (#1598). Each is its own `mc-*` `localStorage` entry, so device sync
 * carries it to the player's other devices (`sync/sync-local.ts`) and two devices hiding different hosts never overwrite
 * each other: one key per hidden host (`mc-live-hidden-host:<hostId>`, the listing's account id, `LiveRoomEntry.hostId`)
 * and one per hidden room (`mc-live-hidden-room:<server>:<code>`). A hidden room's key goes once its listing could no
 * longer be up (`LIVE_ENTRY_TTL_MS`), since a code is reused by later rooms; a hidden host stays until it is shown again.
 * The storage is passed in, so the rules are tested without a browser.
 */
import { LIVE_ENTRY_TTL_MS, type LiveRoomEntry } from "@mc/sync-worker/room-protocol";
import { notifySaveDataChanged } from "../sync/save-data-changed.js";

export const HIDDEN_HOST_PREFIX = "mc-live-hidden-host:";
export const HIDDEN_ROOM_PREFIX = "mc-live-hidden-room:";

/** The part of `Storage` this needs; `key`/`length` list the entries. */
export type HiddenStorage = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;

/** A host the player hid, with the name it had then (shown in the list of hidden hosts). */
export interface HiddenHost {
  readonly hostId: string;
  readonly name: string;
  readonly at: number;
}

/** What the player hid: room places (`<server>:<code>`) and hosts by id. */
export interface LiveHidden {
  readonly rooms: ReadonlySet<string>;
  readonly hosts: ReadonlyMap<string, HiddenHost>;
}

export const NOTHING_HIDDEN: LiveHidden = { rooms: new Set(), hosts: new Map() };

const browserStorage = (): HiddenStorage | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};

/** A room's place in the hidden list: the server it is on (empty for the one in use) and its code. */
export const hiddenRoomPlace = (room: { readonly code: string; readonly server?: string | undefined }): string =>
  `${room.server ?? ""}:${room.code}`;

const keysOf = (storage: HiddenStorage): string[] => {
  const out: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key) out.push(key);
  }
  return out;
};

/** What is hidden now. A hidden room past its time is dropped (and its key removed). Never throws. */
export function liveHidden(storage: HiddenStorage | null = browserStorage(), now = Date.now()): LiveHidden {
  if (!storage) return NOTHING_HIDDEN;
  try {
    const rooms = new Set<string>();
    const hosts = new Map<string, HiddenHost>();
    let pruned = false;
    for (const key of keysOf(storage)) {
      if (key.startsWith(HIDDEN_ROOM_PREFIX)) {
        const at = Number(storage.getItem(key));
        if (Number.isFinite(at) && at + LIVE_ENTRY_TTL_MS > now) rooms.add(key.slice(HIDDEN_ROOM_PREFIX.length));
        else {
          storage.removeItem(key);
          pruned = true;
        }
      } else if (key.startsWith(HIDDEN_HOST_PREFIX)) {
        const hostId = key.slice(HIDDEN_HOST_PREFIX.length);
        const raw: unknown = JSON.parse(storage.getItem(key) ?? "null");
        const { name, at } = (raw ?? {}) as { name?: unknown; at?: unknown };
        if (hostId && typeof name === "string" && typeof at === "number") hosts.set(hostId, { hostId, name, at });
      }
    }
    if (pruned) notifySaveDataChanged("progress");
    return { rooms, hosts };
  } catch {
    return NOTHING_HIDDEN;
  }
}

function write(storage: HiddenStorage | null, change: (s: HiddenStorage) => void): void {
  if (!storage) return;
  try {
    change(storage);
    notifySaveDataChanged("progress");
  } catch {
    // A full or blocked store only means the room shows again.
  }
}

export function hideLiveRoom(
  room: { readonly code: string; readonly server?: string | undefined },
  storage: HiddenStorage | null = browserStorage(),
  now = Date.now(),
): void {
  write(storage, (s) => s.setItem(`${HIDDEN_ROOM_PREFIX}${hiddenRoomPlace(room)}`, String(now)));
}

export function showLiveRoom(place: string, storage: HiddenStorage | null = browserStorage()): void {
  write(storage, (s) => s.removeItem(`${HIDDEN_ROOM_PREFIX}${place}`));
}

/** Hides every room the listing's host lists, now and later. A listing without a `hostId` has no host to hide. */
export function hideLiveHost(
  entry: Pick<LiveRoomEntry, "hostId" | "host">,
  storage: HiddenStorage | null = browserStorage(),
  now = Date.now(),
): void {
  const { hostId } = entry;
  if (!hostId) return;
  write(storage, (s) => s.setItem(`${HIDDEN_HOST_PREFIX}${hostId}`, JSON.stringify({ name: entry.host, at: now })));
}

export function showLiveHost(hostId: string, storage: HiddenStorage | null = browserStorage()): void {
  write(storage, (s) => s.removeItem(`${HIDDEN_HOST_PREFIX}${hostId}`));
}

/** Whether a listing is hidden: its room, or its host. */
export const isLiveHidden = (
  entry: Pick<LiveRoomEntry, "code" | "hostId"> & { readonly server?: string | undefined },
  hidden: LiveHidden,
): boolean =>
  hidden.rooms.has(hiddenRoomPlace(entry)) || (entry.hostId !== undefined && hidden.hosts.has(entry.hostId));
