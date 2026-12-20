/**
 * The rooms and hosts a player hid from "Live now" (#1598). Each is its own `mc-*` `localStorage` entry, so device sync
 * carries it to the player's other devices (`sync/sync-local.ts`) and two devices hiding different hosts never overwrite
 * each other: one key per hidden host (`mc-live-hidden-host:<hostId>`, the listing's account id, `LiveRoomEntry.hostId`)
 * and one per hidden room (`mc-live-hidden-room:<server>:<code>`), where `<server>` is the real server, `official` or the
 * self-hosted server's host, never the view's name for it, so hiding holds when "Official rooms too" is switched and on
 * other devices. A hidden room's stamp is renewed while the room is still listed (at most every half `LIVE_ENTRY_TTL_MS`),
 * and its key goes once the room is gone from the list and its listing could no longer be up, since a code is reused by
 * later rooms; a hidden host stays until it is shown again.
 * The storage is passed in, so the rules are tested without a browser.
 */
import { LIVE_ENTRY_TTL_MS, type LiveRoomEntry } from "@mc/sync-worker/room-protocol";
import type { LiveServer } from "../view/online-model.js";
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
  /** The self-hosted server in use ("" for the official one): what a listing's `custom` or unnamed server means. */
  readonly serverHost: string;
}

export const NOTHING_HIDDEN: LiveHidden = { rooms: new Set(), hosts: new Map(), serverHost: "" };

/** A listing's place of its own, as the view names it (`official`, `custom`, or none for the one in use). */
export interface HiddenRoomRef {
  readonly code: string;
  readonly server?: LiveServer | undefined;
}

/** The real server a listing is on: `official`, or the self-hosted server's host. */
export const serverKeyOf = (server: LiveServer | undefined, serverHost: string): string =>
  server === "official" || serverHost === "" ? "official" : serverHost;

/** Whether a listing is on a self-hosted server. */
export const onSelfHostedServer = (server: LiveServer | undefined, serverHost: string): boolean =>
  serverKeyOf(server, serverHost) !== "official";

/** What a read of the hidden rooms knows: the self-hosted server in use, and the rooms listed right now (when loaded). */
export interface HiddenReadContext {
  readonly serverHost?: string;
  readonly listed?: readonly HiddenRoomRef[];
}

const browserStorage = (): HiddenStorage | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};

/** A room's place in the hidden list: the real server it is on and its code. */
export const hiddenRoomPlace = (room: HiddenRoomRef, serverHost: string): string =>
  `${serverKeyOf(room.server, serverHost)}:${room.code}`;

const keysOf = (storage: HiddenStorage): string[] => {
  const out: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key) out.push(key);
  }
  return out;
};

/**
 * What is hidden now. With the rooms listed right now (`listed`), a hidden room still in the list is stamped again when
 * its stamp is half the listing's time old (so it does not come back while it is up), and one that is gone and past its
 * time is dropped (its key removed). Without `listed` nothing is dropped. Never throws.
 */
export function liveHidden(
  storage: HiddenStorage | null = browserStorage(),
  now = Date.now(),
  context: HiddenReadContext = {},
): LiveHidden {
  const serverHost = context.serverHost ?? "";
  if (!storage) return { ...NOTHING_HIDDEN, serverHost };
  try {
    const rooms = new Set<string>();
    const hosts = new Map<string, HiddenHost>();
    const listed = context.listed ? new Set(context.listed.map((room) => hiddenRoomPlace(room, serverHost))) : null;
    let changed = false;
    for (const key of keysOf(storage)) {
      if (key.startsWith(HIDDEN_ROOM_PREFIX)) {
        const place = key.slice(HIDDEN_ROOM_PREFIX.length);
        const at = Number(storage.getItem(key));
        const fresh = Number.isFinite(at) && at + LIVE_ENTRY_TTL_MS > now;
        if (listed?.has(place) && Number.isFinite(at)) {
          rooms.add(place);
          if (now - at >= LIVE_ENTRY_TTL_MS / 2) {
            storage.setItem(key, String(now));
            changed = true;
          }
        } else if (fresh || (listed === null && Number.isFinite(at))) rooms.add(place);
        else {
          storage.removeItem(key);
          changed = true;
        }
      } else if (key.startsWith(HIDDEN_HOST_PREFIX)) {
        const hostId = key.slice(HIDDEN_HOST_PREFIX.length);
        const raw: unknown = JSON.parse(storage.getItem(key) ?? "null");
        const { name, at } = (raw ?? {}) as { name?: unknown; at?: unknown };
        if (hostId && typeof name === "string" && typeof at === "number") hosts.set(hostId, { hostId, name, at });
      }
    }
    if (changed) notifySaveDataChanged("progress");
    return { rooms, hosts, serverHost };
  } catch {
    return { ...NOTHING_HIDDEN, serverHost };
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
  room: HiddenRoomRef,
  storage: HiddenStorage | null = browserStorage(),
  now = Date.now(),
  serverHost = "",
): void {
  write(storage, (s) => s.setItem(`${HIDDEN_ROOM_PREFIX}${hiddenRoomPlace(room, serverHost)}`, String(now)));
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
  entry: Pick<LiveRoomEntry, "code" | "hostId"> & { readonly server?: LiveServer | undefined },
  hidden: LiveHidden,
): boolean =>
  hidden.rooms.has(hiddenRoomPlace(entry, hidden.serverHost)) ||
  (entry.hostId !== undefined && hidden.hosts.has(entry.hostId));
