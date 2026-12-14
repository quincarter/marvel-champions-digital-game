/**
 * Showing a self-hosted room server that this player has a recovery code or an account (#1454). The official service makes
 * a pass for that one server; the server never sees the code, the account or a session.
 */
import { MAX_SERVER_PASS_LENGTH, serverPassPath, type ServerPassVia } from "@mc/sync-worker/server-pass-protocol";
import { loadAccountSession } from "./account/account-session.js";
import { deriveCredentials, loadSyncCode, type CodeStorage } from "./sync-credentials.js";

const TIMEOUT_MS = 8_000;

/** `signed-out`: the service no longer knows this device's code or account. `unconfirmed`: it gave no answer. */
export type ServerPassFailure = "signed-out" | "unconfirmed";

/** What this device can show, or null. The account when it has both, as a switch to it may not be finished. */
export function serverPassVia(storage: CodeStorage): ServerPassVia | null {
  return loadAccountSession(storage) ? "account" : loadSyncCode(storage) ? "code" : null;
}

/** A pass for the server with this id. Never rejects. */
export async function fetchServerPass(
  server: string,
  deps: {
    readonly storage: CodeStorage;
    readonly service: string | null;
    readonly fetch: (url: string, init: RequestInit) => Promise<Response>;
  },
): Promise<{ readonly pass: string } | ServerPassFailure> {
  const { storage, service } = deps;
  if (!service) return "unconfirmed";
  try {
    const code = loadSyncCode(storage);
    const { spaceId, token } =
      loadAccountSession(storage) ?? (code ? await deriveCredentials(code) : { spaceId: "", token: "" });
    if (!token) return "signed-out";
    const response = await deps.fetch(`${service}${serverPassPath(spaceId)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ server }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 401 || response.status === 404) return "signed-out";
    const pass = response.ok ? ((await response.json()) as { pass?: unknown } | null)?.pass : null;
    return typeof pass === "string" && pass.length <= MAX_SERVER_PASS_LENGTH ? { pass } : "unconfirmed";
  } catch {
    return "unconfirmed";
  }
}
