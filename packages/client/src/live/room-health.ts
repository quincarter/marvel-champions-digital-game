/**
 * What a self-hosted room server says about room passwords (#1454) in its `/health`: `roomPasswords: true` when it
 * knows them (a watcher may then send the `room-password` cap; a server built before them would refuse it) and
 * `roomPassword: "required"` when it asks for one in every room. Read before a host opens a room, so the host is asked
 * for the password first rather than after a refused create, and before a watcher joins. The server is not trusted: the
 * read is capped and timed, and a failed read answers false for both (`answered: false`), which leaves the create's own
 * refusal (400 `password-required`) to ask later. A watcher's hello is the other way round: it sends the cap unless the
 * server answered 200 without `roomPasswords` (see `serverKnowsRoomPasswords`).
 */
import { readCapped } from "./capped-body.js";

/** `/health` is a few lines of JSON. */
const HEALTH_BYTES = 16 * 1024;
const HEALTH_MS = 5_000;

export interface RoomPasswordHealth {
  /** The server knows room passwords. */
  readonly knows: boolean;
  /** The server asks for a password in every room. */
  readonly required: boolean;
  /** The server answered: false when the read failed, so nothing is known either way. */
  readonly answered: boolean;
}

const NOTHING: RoomPasswordHealth = { knows: false, required: false, answered: false };

export async function readRoomPasswordHealth(fetchFn: typeof fetch, server: string): Promise<RoomPasswordHealth> {
  try {
    const response = await fetchFn(`${server}/health`, {
      signal: AbortSignal.timeout(HEALTH_MS),
      credentials: "omit",
      redirect: "error",
    });
    // The room server always answers 200: anything else is a proxy in front of it, and says nothing about the server.
    if (!response.ok) return NOTHING;
    const bytes = await readCapped(response, HEALTH_BYTES);
    if (!bytes) return NOTHING;
    const health = JSON.parse(new TextDecoder().decode(bytes)) as {
      readonly roomPassword?: unknown;
      readonly roomPasswords?: unknown;
    };
    const required = health.roomPassword === "required";
    return { knows: required || health.roomPasswords === true, required, answered: true };
  } catch {
    return NOTHING;
  }
}

/** Whether the server asks for a password in every room. */
export async function readRoomPasswordRule(fetchFn: typeof fetch, server: string): Promise<boolean> {
  return (await readRoomPasswordHealth(fetchFn, server)).required;
}

/**
 * Whether a watch hello may carry the `room-password` cap (#1454). The cap is sent unless the server answered 200 without
 * `roomPasswords` (built before room passwords, or a LAN game): a failed read or a proxy's error says nothing about the
 * server, so it is sent and a locked room asks for its password rather than say it is full. The official server is never
 * asked (`official` is its URL, null when the caller has already ruled it out). Runs in the replay worker, off the main
 * thread.
 */
export async function serverKnowsRoomPasswords(
  syncUrl: string,
  official: string | null,
  fetchFn: typeof fetch = (...args) => globalThis.fetch(...args),
  now: () => number = Date.now,
): Promise<boolean> {
  if (syncUrl === official) return false;
  const kept = knownServers.get(syncUrl);
  if (kept && now() - kept.at < KNOWN_SERVER_MS) return kept.knows;
  const health = await readRoomPasswordHealth(fetchFn, syncUrl);
  if (!health.answered) return true;
  knownServers.set(syncUrl, { knows: health.knows, at: now() });
  return health.knows;
}

/** What a server's health said, for one opening and its password retries rather than a read each time. */
const knownServers = new Map<string, { knows: boolean; at: number }>();
const KNOWN_SERVER_MS = 60_000;

/** Forgets what servers said (tests). */
export const forgetKnownServers = (): void => knownServers.clear();
