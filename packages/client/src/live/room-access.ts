/**
 * Getting into a self-hosted room server, which takes nobody without its password (`room-access-protocol.ts`). The player
 * types it once; what this device keeps is the token the server gave for it, never the password, in IndexedDB, where the
 * page and its workers each read it when they call or connect. A token is sent only to the server that gave it. The
 * official server has no password: for it nothing is looked up and nothing waits.
 */
import {
  accessSubprotocols,
  isRoomAccessToken,
  ROOM_ACCESS_PATH,
  ROOM_BLOCKED_REASON,
  ROOM_JOIN_REASON,
} from "@mc/sync-worker/room-access-protocol";
import { DEV_SYNC_URL, syncServiceUrl } from "../save-data/transfer-config.js";

/** What this device may enter: the tokens self-hosted servers gave it. */
export interface RoomAccess {
  /** A server's token on this device (null: none), or null at once for a server that never has one. Never rejects. */
  token(server: string): Promise<string | null> | null;
  /** Calls `listener` each time the player gave `server` its password, in any tab. Returns the unsubscribe. */
  onEntered(server: string, listener: () => void): () => void;
}

/** For a caller that was given none: no token is ever sent, and nobody enters a password. */
export const noRoomAccess: RoomAccess = { token: () => null, onEntered: () => () => undefined };

const DB_NAME = "mc-room-access";
const STORE = "servers";
const SIGN_IN_TIMEOUT_MS = 8_000;

let opened: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opened ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => {
      const db = request.result;
      // The browser can close it under us (a phone in the background): the next call opens it again.
      db.onclose = () => {
        opened = null;
      };
      db.onversionchange = () => {
        opened = null;
        db.close();
      };
      resolve(db);
    };
    request.onerror = () => reject(request.error ?? new Error("could not open the room server store"));
  }).catch((error: unknown) => {
    // The next call tries again.
    opened = null;
    throw error;
  });
  return opened;
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  let tx: IDBTransaction;
  try {
    tx = (await open()).transaction(STORE, mode);
  } catch {
    // Closed without a word: once more on a new connection.
    opened = null;
    tx = (await open()).transaction(STORE, mode);
  }
  return new Promise((resolve, reject) => {
    const request = work(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error ?? new Error("room server store transaction aborted"));
  });
}

/** Tells the page, its workers and the other tabs that a server was given its password. */
const ENTERED_CHANNEL = "mc-room-access";

/**
 * Whether `server` is the official one, which has no password. The address a dev build takes for it is also where a
 * self-hosted server runs by default, so whatever answers there may well have one.
 */
const neverLocked = (server: string): boolean => server === syncServiceUrl() && server !== DEV_SYNC_URL;

export const deviceRoomAccess: RoomAccess = {
  token: (server) => {
    if (neverLocked(server) || typeof indexedDB === "undefined") return null;
    return run<unknown>("readonly", (store) => store.get(server)).then(
      (token) => (isRoomAccessToken(token) ? token : null),
      () => null,
    );
  },
  onEntered: (server, listener) => {
    if (typeof BroadcastChannel === "undefined") return () => undefined;
    const channel = new BroadcastChannel(ENTERED_CHANNEL);
    channel.onmessage = (event) => {
      if (event.data === server) listener();
    };
    return () => channel.close();
  },
};

/** Everything waiting for `server`'s password (`onceEntered`) tries again. */
export function announceRoomAccess(server: string): void {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(ENTERED_CHANNEL);
  channel.postMessage(server);
  channel.close();
}

export async function keepRoomAccess(server: string, token: string): Promise<void> {
  await run("readwrite", (store) => store.put(token, server));
  announceRoomAccess(server);
}

/**
 * `server` turned `refused` away (null: no token was sent). Calls `then` once, as soon as the player has given it its
 * password, which may have been in another tab just before this. Returns a function that stops waiting.
 */
export function onceEntered(access: RoomAccess, server: string, refused: string | null, then: () => void): () => void {
  let waiting = true;
  const stop = (): void => {
    waiting = false;
    off();
  };
  const entered = (): void => {
    if (!waiting) return;
    stop();
    then();
  };
  const off = access.onEntered(server, entered);
  void access.token(server)?.then((token) => {
    if (token !== null && token !== refused) entered();
  });
  return stop;
}

/** A call to a room server, with this device's token for it when the server has one. Rejects as `fetch` does. */
export async function roomServerFetch(
  deps: { readonly fetch: Fetch; readonly access: RoomAccess },
  server: string,
  path: string,
  init: RequestInit = {},
): Promise<{ readonly response: Response; readonly token: string | null }> {
  // Null at once for a server without a password, so nothing waits.
  const lookup = deps.access.token(server);
  const token = lookup ? await lookup : null;
  const headers = { ...(init.headers as Record<string, string> | undefined), ...accessHeaders(token) };
  return { response: await deps.fetch(`${server}${path}`, { ...init, headers }), token };
}

const accessHeaders = (token: string | null): Record<string, string> =>
  token === null ? {} : { Authorization: `Bearer ${token}` };

/** What a socket offers besides its address, as the rest of the `WebSocket` constructor's arguments. */
export const accessArgs = (token: string | null): [] | [string[]] =>
  token === null ? [] : [accessSubprotocols(token)];

/**
 * `wrong`: not the password. `rate-limited`: too many tries from this network. `blocked`: by an admin. `join`: it asks for
 * more than it was given. `pass`: it didn't take the official service's word for this player. `service`: it could not
 * reach that service. `unreachable`: no answer, or no sense in it.
 */
export type RoomSignInFailure = "wrong" | "rate-limited" | "blocked" | "join" | "pass" | "service" | "unreachable";

/** Why a server says no to a right password, by the `reason` in its answer. */
const REFUSALS: Readonly<Record<string, RoomSignInFailure>> = {
  [ROOM_BLOCKED_REASON]: "blocked",
  [ROOM_JOIN_REASON]: "join",
  pass: "pass",
  service: "service",
};
export type RoomSignIn =
  | { readonly ok: true; readonly token: string }
  | { readonly ok: false; readonly reason: RoomSignInFailure };

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/** Gives `server` its password for a token, with a `pass` from the official service when it asks for one (`sync/server-pass.ts`). */
export async function signInToRoomServer(
  server: string,
  password: string,
  fetchFn: Fetch,
  pass?: string,
): Promise<RoomSignIn> {
  try {
    const response = await fetchFn(`${server}${ROOM_ACCESS_PATH}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password, ...(pass === undefined ? {} : { pass }) }),
      signal: AbortSignal.timeout(SIGN_IN_TIMEOUT_MS),
    });
    if (response.status === 429) return { ok: false, reason: "rate-limited" };
    if (response.status === 400 || response.status === 401) return { ok: false, reason: "wrong" };
    if (response.status === 403 || response.status === 503) {
      const reason = ((await response.json()) as { reason?: unknown } | null)?.reason;
      return { ok: false, reason: (typeof reason === "string" && REFUSALS[reason]) || "unreachable" };
    }
    const token = response.ok ? ((await response.json()) as { token?: unknown } | null)?.token : null;
    return isRoomAccessToken(token) ? { ok: true, token } : { ok: false, reason: "unreachable" };
  } catch {
    return { ok: false, reason: "unreachable" };
  }
}

/** Whether this device has a token for `server` that the server did not turn away. No clear answer is no reason to ask again. */
export async function roomAccessHolds(server: string, fetchFn: Fetch): Promise<boolean> {
  if ((await deviceRoomAccess.token(server)) === null) return false;
  try {
    const signal = AbortSignal.timeout(SIGN_IN_TIMEOUT_MS);
    const deps = { fetch: fetchFn, access: deviceRoomAccess };
    return (await roomServerFetch(deps, server, "/rooms/live", { signal })).response.status !== 401;
  } catch {
    return true;
  }
}
