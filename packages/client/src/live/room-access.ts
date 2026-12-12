/**
 * Getting into a self-hosted room server, which takes nobody without its password (`room-access-protocol.ts`). The player
 * types it once; what this device keeps is the token the server gave for it, never the password, in IndexedDB, where the
 * page and its workers each read it when they call or connect. A token is sent only to the server that gave it. The
 * official server has no password: for it nothing is looked up and nothing waits.
 */
import { accessSubprotocols, isRoomAccessToken, ROOM_ACCESS_PATH } from "@mc/sync-worker/room-access-protocol";
import { syncServiceUrl } from "../save-data/transfer-config.js";

/** A server's token on this device (null: none), or null at once for a server that never has one. Never rejects. */
export type RoomAccessLookup = (server: string) => Promise<string | null> | null;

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

/** This device's token for `server`. */
export const deviceRoomAccess: RoomAccessLookup = (server) => {
  if (server === syncServiceUrl() || typeof indexedDB === "undefined") return null;
  return run<unknown>("readonly", (store) => store.get(server)).then(
    (token) => (isRoomAccessToken(token) ? token : null),
    () => null,
  );
};

export async function keepRoomAccess(server: string, token: string): Promise<void> {
  await run("readwrite", (store) => store.put(token, server));
}

export const accessHeaders = (token: string | null): Record<string, string> =>
  token === null ? {} : { Authorization: `Bearer ${token}` };

/** What a socket offers besides its address, as the rest of the `WebSocket` constructor's arguments. */
export const accessArgs = (token: string | null): [] | [string[]] =>
  token === null ? [] : [accessSubprotocols(token)];

/** `wrong`: not the password. `rate-limited`: too many tries from this network. `unreachable`: no answer, or no sense in it. */
export type RoomSignInFailure = "wrong" | "rate-limited" | "unreachable";
export type RoomSignIn =
  | { readonly ok: true; readonly token: string }
  | { readonly ok: false; readonly reason: RoomSignInFailure };

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/** Gives `server` its password for a token. */
export async function signInToRoomServer(server: string, password: string, fetchFn: Fetch): Promise<RoomSignIn> {
  try {
    const response = await fetchFn(`${server}${ROOM_ACCESS_PATH}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
      signal: AbortSignal.timeout(SIGN_IN_TIMEOUT_MS),
    });
    if (response.status === 429) return { ok: false, reason: "rate-limited" };
    if (response.status === 400 || response.status === 401) return { ok: false, reason: "wrong" };
    const token = response.ok ? ((await response.json()) as { token?: unknown } | null)?.token : null;
    return isRoomAccessToken(token) ? { ok: true, token } : { ok: false, reason: "unreachable" };
  } catch {
    return { ok: false, reason: "unreachable" };
  }
}

/** Whether this device has a token for `server` that the server did not turn away. No clear answer is no reason to ask again. */
export async function roomAccessHolds(server: string, fetchFn: Fetch): Promise<boolean> {
  const token = await deviceRoomAccess(server);
  if (token === null) return false;
  try {
    const signal = AbortSignal.timeout(SIGN_IN_TIMEOUT_MS);
    return (await fetchFn(`${server}/rooms/live`, { headers: accessHeaders(token), signal })).status !== 401;
  } catch {
    return true;
  }
}
