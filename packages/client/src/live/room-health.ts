/**
 * Whether a self-hosted room server asks for a password in every room (#1454): its `/health` says `roomPassword:
 * "required"`. Read before a host opens a room, so the host is asked for the password first rather than after a refused
 * create. The server is not trusted: the read is capped and timed, and any failure answers "not required", which leaves
 * the create's own refusal (400 `password-required`) to ask later.
 */
import { readCapped } from "./capped-body.js";

/** `/health` is a few lines of JSON. */
const HEALTH_BYTES = 16 * 1024;
const HEALTH_MS = 5_000;

export async function readRoomPasswordRule(fetchFn: typeof fetch, server: string): Promise<boolean> {
  try {
    const response = await fetchFn(`${server}/health`, {
      signal: AbortSignal.timeout(HEALTH_MS),
      credentials: "omit",
      redirect: "error",
    });
    if (!response.ok) return false;
    const bytes = await readCapped(response, HEALTH_BYTES);
    if (!bytes) return false;
    const health = JSON.parse(new TextDecoder().decode(bytes)) as { readonly roomPassword?: unknown };
    return health.roomPassword === "required";
  } catch {
    return false;
  }
}
