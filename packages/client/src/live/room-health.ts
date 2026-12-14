/**
 * What a self-hosted room server says about room passwords (#1454) in its `/health`: `roomPasswords: true` when it
 * knows them (a watcher may then send the `room-password` cap; a server built before them would refuse it) and
 * `roomPassword: "required"` when it asks for one in every room. Read before a host opens a room, so the host is asked
 * for the password first rather than after a refused create, and before a watcher joins. The server is not trusted: the
 * read is capped and timed, and any failure answers false for both, which leaves the create's own refusal (400
 * `password-required`) to ask later and a watcher on the plain hello.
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
