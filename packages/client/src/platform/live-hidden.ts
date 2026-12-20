/**
 * The rooms and hosts a player hid from "Live now" (#1598). Each is its own `mc-*` `localStorage` entry, so device sync
 * carries it to the player's other devices (`sync/sync-local.ts`) and two devices hiding different hosts never overwrite
 * each other: one key per hidden host (`mc-live-hidden-host:<hostId>`, the listing's account id, `LiveRoomEntry.hostId`)
 * and one per hidden room (`mc-live-hidden-room:<server>:<code>`), where `<server>` is the real server, `official` or the
 * self-hosted server's host, never the view's name for it, so hiding holds when "Official rooms too" is switched and on
 * other devices. A hidden room's key expires on a long fixed age
 * (`HIDDEN_ROOM_TTL_MS`, since a code is reused by later rooms); while the room is seen in a real list its stamp is
 * renewed (written only once it is `HIDDEN_ROOM_RENEW_MS` old, so sync stays quiet). A key is never dropped because a
 * room is missing from a list (a failed fetch, one of two servers, another server's list): that list proves nothing.
 * A hidden host stays until it is shown again, and only counts for rooms on the official server (a self-hosted
 * directory's `hostId` is its own say-so).
 * The storage is passed in, so the rules are tested without a browser.
 */
import type { LiveRoomEntry } from "@mc/sync-worker/room-protocol";
import type { LiveServer } from "../view/online-model.js";
import { notifySaveDataChanged } from "../sync/save-data-changed.js";

export const HIDDEN_HOST_PREFIX = "mc-live-hidden-host:";
export const HIDDEN_ROOM_PREFIX = "mc-live-hidden-room:";
/** A hidden room's key goes this long after its last stamp (24 h). */
export const HIDDEN_ROOM_TTL_MS = 24 * 60 * 60 * 1000;
/** A hidden room seen in a list gets a new stamp once its own is this old (6 h). */
export const HIDDEN_ROOM_RENEW_MS = 6 * 60 * 60 * 1000;

/** The part of `Storage` this needs; `key`/`length` list the entries. */
export type HiddenStorage = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;

/** A host the player hid. `name` (what the host was called then) and `at` are kept as stored, for a list of hidden hosts to show; nothing lists them yet. */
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
 * What is hidden now. A hidden room seen in `listed` (the rooms of a real list) is stamped again once its stamp is
 * `HIDDEN_ROOM_RENEW_MS` old; one whose stamp is past `HIDDEN_ROOM_TTL_MS` is dropped (its key removed). A room missing
 * from `listed`, or no list at all, drops nothing. Never throws.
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
        if (!Number.isFinite(at) || now - at >= HIDDEN_ROOM_TTL_MS) {
          storage.removeItem(key);
          changed = true;
        } else {
          rooms.add(place);
          if (listed?.has(place) && now - at >= HIDDEN_ROOM_RENEW_MS) {
            storage.setItem(key, String(now));
            changed = true;
          }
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
  // A self-hosted directory's `hostId` is untrusted: only the official server's hosts can be hidden.
  (entry.hostId !== undefined &&
    !onSelfHostedServer(entry.server, hidden.serverHost) &&
    hidden.hosts.has(entry.hostId));
