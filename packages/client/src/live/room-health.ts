/**
 * What a self-hosted room server says about room passwords (#1454) in its `/health`: `roomPasswords: true` when it
 * knows them (a watcher may then send the `room-password` cap; a server built before them would refuse it) and
 * `roomPassword: "required"` when it asks for one in every room. Read before a host opens a room, so the host is asked
 * for the password first rather than after a refused create, and before a watcher joins. The server is not trusted: the
 * read is capped and timed, and a failed read answers false for both (`answered: false`), which leaves the create's own
 * refusal (400 `password-required`) to ask later. A watcher's hello is the other way round: it sends the cap unless the
 * server answered 200 without `roomPasswords` (see `roomPasswordsDecision`).
 */
import { readCapped } from "./capped-body.js";
import { ROOM_HEALTH_MS } from "./watch-deadlines.js";

/** `/health` is a few lines of JSON. */
const HEALTH_BYTES = 16 * 1024;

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
      signal: AbortSignal.timeout(ROOM_HEALTH_MS),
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
 * What the main thread tells the replay worker about the `room-password` cap of a watch link's hello (#1454): `ask` reads
 * the server's `/health`; `yes` and `no` are what an earlier read of the same link's opening said, so its password
 * retries do not read it again. Absent: the cap is not sent (the official server, which is never asked).
 */
export type RoomPasswordsMode = "ask" | "yes" | "no";

/** What the worker decides for a watch hello: whether it carries the cap, and what a read learned (to keep for the retries). */
export interface RoomPasswordsDecision {
  readonly cap: boolean;
  /** The server answered 200: what it said. Absent when nothing was read or the read failed (nothing is known then). */
  readonly learned?: "yes" | "no";
}

/**
 * Whether a watch hello may carry the `room-password` cap (#1454). The cap is sent unless the server answered 200 without
 * `roomPasswords` (built before room passwords, or a LAN game): a failed read or a proxy's error says nothing about the
 * server, so it is sent and a locked room asks for its password rather than say it is full. Runs in the replay worker, off
 * the main thread; the opening's retries pass the answer back (`yes`/`no`) so only the first one reads `/health`.
 */
export async function roomPasswordsDecision(
  mode: RoomPasswordsMode | undefined,
  syncUrl: string,
  fetchFn: typeof fetch = (...args) => globalThis.fetch(...args),
): Promise<RoomPasswordsDecision> {
  if (mode === undefined || mode === "no") return { cap: false };
  if (mode === "yes") return { cap: true };
  const health = await readRoomPasswordHealth(fetchFn, syncUrl);
  if (!health.answered) return { cap: true };
  return { cap: health.knows, learned: health.knows ? "yes" : "no" };
}
